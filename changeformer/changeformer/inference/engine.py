import os
import time
import logging
from typing import Dict, Any, Optional, Tuple
import numpy as np
from PIL import Image
import torch

from changeformer.model.changeformer_v6 import ChangeFormerV6
from changeformer.preprocessing.transforms import prepare_bitemporal_tensors
from changeformer.inference.statistics import compute_change_statistics, generate_change_overlay

logger = logging.getLogger("ChangeFormer.Inference")


class ChangeFormerEngine:
    """
    Inference Engine for Bi-Temporal Remote-Sensing Change Detection:
    - Automatically loads model onto GPU (cuda:0) if available or CPU
    - Uses torch.inference_mode()
    - Profiles latency, CUDA allocation, and peak VRAM
    - Produces binary change masks, confidence maps, visual overlays, and SIH JSON
    """
    def __init__(self, checkpoint_path: str, device: Optional[str] = None):
        if device is None:
            self.device = torch.device("cuda:0" if torch.cuda.is_available() else "cpu")
        else:
            self.device = torch.device(device)

        logger.info(f"Initializing ChangeFormer on device: {self.device}")
        
        load_start = time.time()
        self.model = ChangeFormerV6(input_nc=3, output_nc=2, embed_dim=256)
        self.model.load_checkpoint(checkpoint_path, device=self.device)
        self.model.to(self.device)
        self.model.eval()
        self.model_load_time_s = time.time() - load_start

        logger.info(f"ChangeFormerV6 loaded in {self.model_load_time_s:.2f}s")

    def infer_pair(
        self,
        img_t1,
        img_t2,
        pixel_resolution_m: Optional[float] = None,
        threshold: float = 0.5
    ) -> Dict[str, Any]:
        """
        Runs bi-temporal change detection on T1 and T2 images.
        img_t1, img_t2: PIL Image, filepath, or numpy array
        threshold: Decision threshold for change probability (default 0.5)
        """
        t1_tensor, t2_tensor = prepare_bitemporal_tensors(img_t1, img_t2)
        t1_tensor = t1_tensor.to(self.device)
        t2_tensor = t2_tensor.to(self.device)

        if self.device.type == "cuda":
            torch.cuda.empty_cache()
            torch.cuda.reset_peak_memory_stats()
            mem_before = torch.cuda.memory_allocated()

        start_time = time.perf_counter()
        with torch.inference_mode():
            outputs = self.model(t1_tensor, t2_tensor)
            # Final full-resolution prediction is the last element
            final_logits = outputs[-1]  # (1, 2, 256, 256)

            # Softmax to get change probability
            probs = torch.softmax(final_logits, dim=1)
            confidence_change = probs[0, 1].detach().cpu().numpy()  # (256, 256)

            # Binary mask using configurable threshold (default 0.5 == argmax)
            binary_mask = (confidence_change >= threshold).astype(np.uint8) * 255

        inference_time_ms = (time.perf_counter() - start_time) * 1000.0

        # Memory profiling
        metrics = {
            "device": str(self.device),
            "inference_time_ms": round(inference_time_ms, 2),
            "model_load_time_s": round(self.model_load_time_s, 2),
        }

        if self.device.type == "cuda":
            metrics["cuda_allocated_mb"] = round(torch.cuda.memory_allocated() / (1024 ** 2), 2)
            metrics["cuda_peak_mb"] = round(torch.cuda.max_memory_allocated() / (1024 ** 2), 2)

        # Statistics
        stats = compute_change_statistics(binary_mask, pixel_resolution_m=pixel_resolution_m)

        # Prepare visual composite for T2
        if isinstance(img_t2, str):
            t2_pil = Image.open(img_t2).convert("RGB").resize((256, 256))
            t2_np = np.array(t2_pil)
        elif isinstance(img_t2, Image.Image):
            t2_np = np.array(img_t2.convert("RGB").resize((256, 256)))
        elif isinstance(img_t2, np.ndarray):
            t2_np = img_t2
        else:
            t2_np = np.zeros((256, 256, 3), dtype=np.uint8)

        overlay = generate_change_overlay(t2_np, binary_mask)

        # Average confidence over changed pixels
        changed_pixels_idx = (binary_mask > 0)
        avg_confidence = float(np.mean(confidence_change[changed_pixels_idx])) if np.any(changed_pixels_idx) else 0.0
        stats["mean_change_confidence"] = round(avg_confidence, 4)

        return {
            "mask": binary_mask,
            "confidence_map": confidence_change,
            "overlay": overlay,
            "statistics": stats,
            "metrics": metrics
        }
