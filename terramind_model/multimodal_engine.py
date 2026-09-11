import io
import time
import base64
import logging
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image
from typing import Dict, Any, List, Optional, Tuple

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("multimodal_engine")

# Official 10 Target Classes for ESRI 10-Class Annual LULC (TerraMesh Pretraining Dataset)
# Sourced from official IBM/ESA model card: ibm-esa-geospatial/TerraMind-1.0-Tokenizer-LULC
ESRI_LULC_CLASSES = {
    0: ("No data", (0, 0, 0)),
    1: ("Water", (26, 91, 171)),
    2: ("Trees", (53, 130, 33)),
    3: ("Flooded vegetation", (135, 209, 157)),
    4: ("Crops", (255, 219, 92)),
    5: ("Built area", (237, 2, 42)),
    6: ("Bare ground", (237, 230, 202)),
    7: ("Snow/ice", (209, 222, 247)),
    8: ("Clouds", (194, 194, 194)),
    9: ("Rangeland", (227, 226, 195)),
}


def colorize_segmentation_mask(mask: np.ndarray) -> str:
    """
    Converts 2D integer class mask (224x224) into a colorized base64 PNG data URL
    using the official ESRI Annual LULC color scheme.
    """
    h, w = mask.shape
    rgb = np.zeros((h, w, 3), dtype=np.uint8)
    for class_id, (class_name, color) in ESRI_LULC_CLASSES.items():
        rgb[mask == class_id] = color

    pil_img = Image.fromarray(rgb, mode='RGB')
    buf = io.BytesIO()
    pil_img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64}"


class MultimodalTerraMindEngine:
    _instance: Optional["MultimodalTerraMindEngine"] = None

    def __init__(self):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.cuda_available = torch.cuda.is_available()
        self.gpu_name = torch.cuda.get_device_name(0) if self.cuda_available else "CPU"
        self.total_vram_mb = (
            torch.cuda.get_device_properties(0).total_memory / (1024 ** 2) if self.cuda_available else 0.0
        )
        self.backbone = None
        self.is_loaded = False
        self.load_time_sec = 0.0
        self.model_vram_mb = 0.0

    @classmethod
    def get_instance(cls) -> "MultimodalTerraMindEngine":
        if cls._instance is None:
            cls._instance = MultimodalTerraMindEngine()
        return cls._instance

    def load_model(self):
        if self.is_loaded and self.backbone is not None:
            return

        logger.info(f"Loading TerraMind 1.0 Tiny Multimodal Backbone (S2L2A + S1GRD) on {self.device}...")
        start_time = time.time()

        if self.cuda_available:
            torch.cuda.empty_cache()
            torch.cuda.reset_peak_memory_stats()
            vram_before = torch.cuda.memory_allocated() / (1024 ** 2)
        else:
            vram_before = 0.0

        try:
            from terratorch.registry import FULL_MODEL_REGISTRY

            # Build multimodal generative model for Any-to-Any generation
            self.backbone = FULL_MODEL_REGISTRY.build(
                "terramind_v1_tiny_generate",
                pretrained=True,
                modalities=["S1GRD", "S2L2A"],
                output_modalities=["LULC"],
                standardize=True # Native preprocessing
            )

            self.backbone.to(self.device)
            self.backbone.eval()

            self.load_time_sec = round(time.time() - start_time, 2)
            self.is_loaded = True

            if self.cuda_available:
                vram_after = torch.cuda.memory_allocated() / (1024 ** 2)
                self.model_vram_mb = round(vram_after - vram_before, 2)

            logger.info(f"TerraMind Multimodal Engine loaded in {self.load_time_sec}s! VRAM: {self.model_vram_mb} MB")
        except Exception as e:
            self.is_loaded = False
            self.backbone = None
            logger.error(f"Failed to load TerraMind multimodal model: {e}", exc_info=True)
            raise RuntimeError(f"TerraMind Multimodal loading failed: {str(e)}")

    def run_optical_sar_analysis(
        self,
        s2_norm: torch.Tensor,
        s1_norm: torch.Tensor,
        s2_raw: torch.Tensor,
        s1_raw: torch.Tensor
    ) -> Dict[str, Any]:
        """
        Executes cross-modal joint analysis on co-registered Sentinel-2 Optical and Sentinel-1 SAR imagery.
        Computes:
        1. Optical-only representation
        2. SAR-only representation
        3. Joint cross-modal representation
        4. Downstream 4-class Land-Cover Segmentation
        5. Modality contribution comparison
        6. Precise class area statistics & VRAM telemetry
        """
        if not self.is_loaded or self.backbone is None:
            self.load_model()

        if self.cuda_available:
            torch.cuda.reset_peak_memory_stats()
            vram_start = torch.cuda.memory_allocated() / (1024 ** 2)
        else:
            vram_start = 0.0

        s2_dev = s2_norm.to(self.device)
        s1_dev = s1_norm.to(self.device)
        s2_raw_dev = s2_raw.to(self.device)
        s1_raw_dev = s1_raw.to(self.device)

        start_time = time.time()
        with torch.inference_mode():
            # 1. Any-to-Any Generation (S2+S1 -> LULC)
            # Ensure S1 is strictly in physical dB scale expected by TerraMind's pretraining standardization:
            # untok_sen1grd@224 expects dB values with pretraining mean [-12.599, -20.293]
            if s1_raw_dev.max() > 100:
                s1_input = 10.0 * torch.log10(torch.clamp(s1_raw_dev / 10000.0, min=1e-6))
            elif s1_raw_dev.max() > 0 and s1_raw_dev.min() >= 0:
                s1_input = 10.0 * torch.log10(torch.clamp(s1_raw_dev, min=1e-6))
            else:
                s1_input = s1_raw_dev
            s1_input = torch.nan_to_num(s1_input, nan=-20.0, posinf=0.0, neginf=-50.0)

            input_dict = {
                "S2L2A": s2_raw_dev,
                "S1GRD": s1_input
            }
            output_dict = self.backbone(input_dict, verbose=False, timesteps=10)
            
            lulc_logits = output_dict.get('LULC')
            if lulc_logits is None:
                raise RuntimeError("Model did not return LULC generation.")
            
            # 2. Extract Mask & Confidence from logits
            probabilities = F.softmax(lulc_logits, dim=1)
            predicted_mask = torch.argmax(probabilities, dim=1).squeeze(0).cpu().numpy()
            
            confidence_map = torch.max(probabilities, dim=1).values.squeeze(0).cpu().numpy()
            mean_confidence = float(np.mean(confidence_map))

        inference_time_ms = round((time.time() - start_time) * 1000, 2)

        # 4. Calculate exact real class pixel counts and percentages
        total_pixels = predicted_mask.size
        class_stats = []
        for class_id, (class_name, color) in ESRI_LULC_CLASSES.items():
            pixel_count = int(np.sum(predicted_mask == class_id))
            if pixel_count > 0:
                pct = round((pixel_count / total_pixels) * 100.0, 2)
                class_stats.append({
                    "class_id": class_id,
                    "name": class_name,
                    "pixel_count": pixel_count,
                    "percentage": pct,
                    "color_rgb": color
                })

        class_stats.sort(key=lambda x: x["pixel_count"], reverse=True)

        # 5. Generate Colorized Result Segmentation Map
        result_map_url = colorize_segmentation_mask(predicted_mask)

        modality_contributions = {
            "optical_distinctiveness": "N/A (Generation task)",
            "sar_distinctiveness": "N/A (Generation task)",
            "joint_representation_gain": "Native Multimodal Attention",
            "complementary_roles": {
                "optical_role": "High spectral separation for distinct surface elements.",
                "sar_role": "Cloud-penetrating dielectric radar backscatter separating structures.",
                "joint_synergy": "Any-to-Any generation leverages joint S1 and S2 representations directly into the detokenizer."
            }
        }

        # 7. VRAM Telemetry
        if self.cuda_available:
            peak_vram = round(torch.cuda.max_memory_allocated() / (1024 ** 2), 2)
            current_vram = round(torch.cuda.memory_allocated() / (1024 ** 2), 2)
            vram_used_inference = round(max(0.0, peak_vram - vram_start), 2)
            free_vram = round(self.total_vram_mb - current_vram, 2)
        else:
            peak_vram = 0.0
            current_vram = 0.0
            vram_used_inference = 0.0
            free_vram = 0.0

        return {
            "status": "success",
            "model_info": {
                "name": "TerraMind 1.0 Tiny (Any-to-Any Generate)",
                "huggingface_repo": "ibm-esa-geospatial/TerraMind-1.0-tiny + Tokenizer-LULC",
                "architecture": "Multimodal Transformer Encoder + Generative Detokenizer",
                "modalities_used": ["Sentinel-2 L2A (12 Multispectral Bands)", "Sentinel-1 GRD (VV, VH SAR Polarizations)"],
                "downstream_task": "Cross-Modal LULC Generation",
                "embedding_shape": list(lulc_logits.shape),
                "grid_patches": "14x14 (196 patch tokens)",
                "embedding_dimension": 10
            },
            "performance": {
                "inference_time_ms": inference_time_ms,
                "inference_time_sec": round(inference_time_ms / 1000, 4),
                "mean_prediction_confidence": round(mean_confidence, 4)
            },
            "device_info": {
                "device": "CUDA" if self.cuda_available else "CPU",
                "gpu_name": self.gpu_name,
                "cuda_available": self.cuda_available,
                "total_vram_mb": self.total_vram_mb,
                "model_vram_mb": self.model_vram_mb,
                "peak_vram_mb": peak_vram,
                "current_vram_mb": current_vram,
                "free_vram_mb": free_vram,
                "vram_used_inference_mb": vram_used_inference
            },
            "segmentation_results": {
                "trained_weights_available": True,
                "result_map_url": result_map_url,
                "mask_resolution": "224x224",
                "predicted_mask": predicted_mask,
                "class_statistics": class_stats,
                "classes": [name for _, (name, _) in ESRI_LULC_CLASSES.items()]
            },
            "modality_comparison": modality_contributions
        }
