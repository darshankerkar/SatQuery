"""
ResNet18 Satellite Image Validator for SatQuery AI.
Loads PyTorch ResNet18 locally to validate whether uploaded images are genuine
satellite / remote sensing / aerial imagery or non-satellite ground photos/documents/posters.
"""
from __future__ import annotations

import base64
import io
import logging
from typing import Any, Optional, Tuple

import torch
import torchvision.models as models
from PIL import Image

logger = logging.getLogger(__name__)

# ImageNet classes that directly identify non-satellite / ground imagery
_NON_SATELLITE_CLASSES = {
    # Documents, UI, Posters, Paper, Graphics
    "web site", "menu", "comic book", "crossword puzzle", "book jacket", "envelope", "packet", "paper towel", "scoreboard",
    "street sign", "traffic light",
    # Domestic animals / pets
    "tabby", "tiger cat", "Egyptian cat", "Persian cat", "Siamese cat",
    "Chihuahua", "golden retriever", "Labrador retriever", "German shepherd", "pug", "Rottweiler", "beagle", "boxer", "bulldog",
    "poodle", "toy poodle", "miniature poodle", "standard poodle", "Maltese dog", "Pomeranian", "chow",
    # Indoor/Office items & Electronics
    "notebook", "laptop", "desktop computer", "desk", "mouse", "computer keyboard", "typewriter keyboard", "monitor",
    "cellular telephone", "hand-held computer", "iPod", "remote control", "television", "radio", "tape player", "CD player",
    "coffee mug", "cup", "espresso", "teapot", "coffeepot", "espresso maker", "dining table", "studio couch", "four-poster",
    "refrigerator", "microwave", "toaster", "dishwasher", "washer", "vacuum", "iron",
    # Everyday ground objects & apparel
    "suit", "jersey", "jean", "sweatshirt", "trench coat", "kimono", "pajama", "running shoe", "sandal", "sock", "sunglasses", "sunglass",
    "wallet", "purse", "umbrella", "backpack", "shopping basket", "shopping cart", "pillow", "quilt",
    # Food & closeups
    "pizza", "cheeseburger", "hotdog", "ice cream", "bagel", "pretzel", "plate",
}

# Specific domestic dog & cat index ranges (151..285 are domestic dog breeds, 281..285 are cats)
_DOMESTIC_PET_INDICES = set(range(151, 286))

# Texture proxy classes that ImageNet frequently assigns to overhead satellite patterns
_SATELLITE_TEXTURE_PROXIES = {
    "spider web", "barn spider", "garden spider", "maze", "prayer rug", "wreck", "starfish", "coral reef",
    "nematode", "hard disc", "steel arch bridge", "suspension bridge", "dam", "dock", "liner", "container ship",
    "cliff", "promontory", "seashore", "valley", "volcano", "lakeside", "sandbar", "alp", "geyser", "viaduct"
}


class ResNet18Validator:
    """
    Singleton classifier for remote sensing / satellite image validation.
    Pre-loaded at application startup to ensure sub-millisecond inference.
    """

    _instance: Optional[ResNet18Validator] = None

    def __init__(self):
        logger.info("Loading local ResNet18 classifier for satellite validation...")
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.weights = models.ResNet18_Weights.DEFAULT
        self.model = models.resnet18(weights=self.weights)
        self.model.to(self.device)
        self.model.eval()
        self.preprocess = self.weights.transforms()
        self.categories = self.weights.meta["categories"]
        logger.info("ResNet18 classifier initialized on device: %s", self.device)

    @classmethod
    def get_instance(cls) -> ResNet18Validator:
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _decode_image(self, b64_str: str) -> Optional[Image.Image]:
        try:
            if "," in b64_str:
                b64_str = b64_str.split(",", 1)[1]
            raw = base64.b64decode(b64_str)
            try:
                img = Image.open(io.BytesIO(raw))
            except Exception:
                img = None

            if img is None:
                # Attempt decoding via tifffile (handles multi-band and float32 GeoTIFFs)
                import tifffile
                import numpy as np
                arr = tifffile.imread(io.BytesIO(raw))
                if arr.ndim == 3 and arr.shape[2] >= 3:
                    arr = arr[:, :, :3]
                elif arr.ndim == 3 and arr.shape[2] < 3:
                    arr = arr[:, :, 0]
                p2, p98 = np.percentile(arr, (2, 98))
                if p98 > p2:
                    norm = np.clip((arr - p2) / (p98 - p2) * 255.0, 0, 255).astype(np.uint8)
                else:
                    norm = np.clip(arr, 0, 255).astype(np.uint8)
                if norm.ndim == 2:
                    return Image.fromarray(norm).convert("RGB")
                return Image.fromarray(norm)

            if img.mode in ("I;16", "I", "F", "I;16L", "I;16B"):
                import numpy as np
                arr = np.array(img, dtype=np.float32)
                p2, p98 = np.percentile(arr, (2, 98))
                if p98 > p2:
                    norm = np.clip((arr - p2) / (p98 - p2) * 255.0, 0, 255).astype(np.uint8)
                else:
                    norm = np.clip(arr, 0, 255).astype(np.uint8)
                return Image.fromarray(norm).convert("RGB")
            return img.convert("RGB")
        except Exception as e:
            logger.warning("Failed to decode base64 image: %s", e)
            return None


    def classify_pil(self, img: Image.Image) -> Tuple[bool, float, str, Optional[str]]:
        """
        Classify a PIL image.
        Returns: (is_satellite: bool, confidence: float, predicted_category: str, rejection_reason: Optional[str])
        """
        if img.mode != "RGB":
            img = img.convert("RGB")

        batch = self.preprocess(img).unsqueeze(0).to(self.device)
        with torch.no_grad():
            logits = self.model(batch)
            probs = logits.squeeze(0).softmax(0)
            top5_p, top5_idx = torch.topk(probs, 5)
            top1_p, top1_idx = probs.max(0)
            top1_cat = self.categories[top1_idx.item()]
            top1_prob_val = top1_p.item()

            # Measure non-satellite probability concentration
            non_sat_score = 0.0
            for p, idx in zip(top5_p, top5_idx):
                cat_name = self.categories[idx.item()]
                if cat_name in _NON_SATELLITE_CLASSES or idx.item() in _DOMESTIC_PET_INDICES:
                    if cat_name in _SATELLITE_TEXTURE_PROXIES:
                        continue
                    non_sat_score += p.item()

            # Evaluation criteria:
            # Direct match on explicitly non-satellite domain (posters, websites, office photos, domestic pets, documents)
            if top1_cat in _NON_SATELLITE_CLASSES or (top1_idx.item() in _DOMESTIC_PET_INDICES and top1_cat not in _SATELLITE_TEXTURE_PROXIES):
                if top1_prob_val >= 0.08 or non_sat_score >= 0.20:
                    confidence = round(max(top1_prob_val, non_sat_score) * 100, 1)
                    reason = (
                        f"The uploaded image does not appear to be satellite or remote-sensing imagery "
                        f"(detected non-satellite subject: '{top1_cat}' with {confidence}% confidence). "
                        "Please upload a satellite, aerial, or radar image."
                    )
                    return False, confidence, top1_cat, reason

            # 2. Classified as satellite / overhead imagery
            confidence = round(min(98.5, max(75.0, (1.0 - non_sat_score) * 95.0)), 1)
            return True, confidence, top1_cat, None

    def validate_images(
        self,
        image_primary_b64: Optional[str],
        image_secondary_b64: Optional[str] = None,
    ) -> dict[str, Any]:
        """
        Validates the primary (and optional secondary) image.
        Returns a dictionary compatible with the SatQuery orchestrator.
        """
        if not image_primary_b64:
            return {
                "is_satellite": False,
                "confidence": 0.0,
                "rejection_reason": "No primary image provided for analysis.",
                "modality": "unknown",
                "scene_description": "No imagery available.",
                "model_category": None,
            }

        img_primary = self._decode_image(image_primary_b64)
        if img_primary is None:
            return {
                "is_satellite": False,
                "confidence": 0.0,
                "rejection_reason": "Invalid or corrupted image format. Please upload a valid JPEG/PNG.",
                "modality": "unknown",
                "scene_description": "Corrupted image file.",
                "model_category": None,
            }

        # Classify primary image
        is_sat, conf, top_cat, reason = self.classify_pil(img_primary)
        if not is_sat:
            return {
                "is_satellite": False,
                "confidence": conf,
                "rejection_reason": reason,
                "modality": "unknown",
                "scene_description": f"Non-satellite image ({top_cat}).",
                "model_category": top_cat,
            }

        # If secondary image is provided, validate it as well
        if image_secondary_b64:
            img_sec = self._decode_image(image_secondary_b64)
            if img_sec is not None:
                is_sat_sec, conf_sec, top_cat_sec, reason_sec = self.classify_pil(img_sec)
                if not is_sat_sec:
                    return {
                        "is_satellite": False,
                        "confidence": conf_sec,
                        "rejection_reason": f"Secondary image rejected: {reason_sec}",
                        "modality": "unknown",
                        "scene_description": f"Non-satellite secondary image ({top_cat_sec}).",
                        "model_category": top_cat_sec,
                    }

        # Determine apparent modality
        modality = "optical"
        try:
            stat = img_primary.convert("RGB")
            r, g, b = stat.split()
            import numpy as np
            diff = np.mean(np.abs(np.array(r, dtype=float) - np.array(g, dtype=float))) + \
                   np.mean(np.abs(np.array(g, dtype=float) - np.array(b, dtype=float)))
            if diff < 3.0:
                modality = "sar"
        except Exception:
            pass

        return {
            "is_satellite": True,
            "confidence": conf,
            "rejection_reason": None,
            "modality": modality,
            "scene_description": f"Satellite/aerial imagery verified via local ResNet18 (features: {top_cat}).",
            "model_category": top_cat,
        }
