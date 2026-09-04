from typing import Dict, Any, Optional
import numpy as np
from PIL import Image


def compute_change_statistics(
    change_mask: np.ndarray,
    pixel_resolution_m: Optional[float] = None
) -> Dict[str, Any]:
    """
    Computes rigorous change statistics from binary mask (0: unchanged, 1 or 255: changed).
    Calculates exact pixel counts, percentage, and real-world area in m² and hectares if resolution is provided.
    """
    binary_mask = (change_mask > 0).astype(np.uint8)
    total_pixels = int(binary_mask.size)
    changed_pixels = int(np.sum(binary_mask))
    unchanged_pixels = total_pixels - changed_pixels
    changed_pct = (changed_pixels / total_pixels * 100.0) if total_pixels > 0 else 0.0

    stats = {
        "total_pixels": total_pixels,
        "changed_pixels": changed_pixels,
        "unchanged_pixels": unchanged_pixels,
        "changed_percentage": round(changed_pct, 2),
    }

    if pixel_resolution_m is not None and pixel_resolution_m > 0:
        pixel_area_m2 = pixel_resolution_m * pixel_resolution_m
        changed_area_m2 = changed_pixels * pixel_area_m2
        changed_area_hectares = changed_area_m2 / 10000.0
        stats["pixel_resolution_m"] = round(pixel_resolution_m, 2)
        stats["changed_area_m2"] = round(changed_area_m2, 2)
        stats["changed_area_hectares"] = round(changed_area_hectares, 4)

    return stats


def generate_change_overlay(
    image_t2: np.ndarray,
    change_mask: np.ndarray,
    overlay_color: tuple = (255, 30, 30),
    alpha: float = 0.55
) -> np.ndarray:
    """
    Overlays detected changes onto the Time T2 image in bright red highlight.
    image_t2: (H, W, 3) uint8 array
    change_mask: (H, W) uint8 array (0 or 255)
    Returns: (H, W, 3) uint8 RGB composite array
    """
    if image_t2.dtype != np.uint8:
        # Scale if float [0, 1] or [-1, 1]
        if image_t2.min() < 0:
            image_t2 = ((image_t2 * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8)
        elif image_t2.max() <= 1.0:
            image_t2 = (image_t2 * 255).clip(0, 255).astype(np.uint8)
        else:
            image_t2 = image_t2.clip(0, 255).astype(np.uint8)

    if image_t2.ndim == 2:
        image_t2 = np.stack([image_t2] * 3, axis=-1)

    binary = (change_mask > 0)
    overlay = image_t2.copy()
    
    # Blend changed pixels
    color_patch = np.zeros_like(image_t2)
    color_patch[:] = overlay_color
    
    blended = (overlay.astype(np.float32) * (1 - alpha) + color_patch.astype(np.float32) * alpha).astype(np.uint8)
    overlay[binary] = blended[binary]

    return overlay
