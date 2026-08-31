"""
Specialist model stubs for SatQuery AI.
Each model returns a structured dict that Gemini then uses to generate the explanation.
These stubs simulate the interface; replace each run() with real inference later.
"""
from __future__ import annotations
import base64, io
from typing import Any

# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────

def _b64_to_pil(b64: str):
    """Convert a base64-encoded image string to a PIL Image (if Pillow available)."""
    try:
        from PIL import Image
        data = base64.b64decode(b64)
        return Image.open(io.BytesIO(data)).convert("RGB")
    except Exception:
        return None


# ─────────────────────────────────────────────
# VQA
# ─────────────────────────────────────────────

def run_vqa(image_b64: str, query: str) -> dict[str, Any]:
    """
    Remote-sensing VQA stub.
    Replace the body with a call to a real RS-VQA model (e.g. RSVQA, CLIP-based).
    """
    img = _b64_to_pil(image_b64)
    size_hint = f"{img.width}×{img.height}px" if img else "unknown size"

    return {
        "model": "vqa",
        "raw_answer": f"[VQA stub] The model processed a {size_hint} image for query: '{query}'. "
                      "Actual inference not yet connected — replace this stub with your RS-VQA endpoint.",
        "confidence": 0.0,
        "supported": True,
        "fallback": True,
        "bounding_boxes": [],
        "masks": [],
        "change_map": None,
    }


# ─────────────────────────────────────────────
# Grounding
# ─────────────────────────────────────────────

def run_grounding(image_b64: str, query: str) -> dict[str, Any]:
    """
    Remote-sensing grounding stub.
    Replace with a real grounding model (e.g. GLIP, GeoGrounding-DINO).
    """
    img = _b64_to_pil(image_b64)
    size_hint = f"{img.width}×{img.height}px" if img else "unknown size"

    return {
        "model": "grounding",
        "raw_answer": f"[Grounding stub] Processed {size_hint} image for query: '{query}'. "
                      "Real bounding-box predictions not yet connected.",
        "confidence": 0.0,
        "supported": True,
        "fallback": True,
        "bounding_boxes": [
            # Stub placeholder — coordinates are normalised 0-100
            {"id": "bb-stub-1", "label": "Region of Interest (stub)", "confidence": 0.0,
             "x": 20, "y": 20, "width": 40, "height": 35}
        ],
        "masks": [],
        "change_map": None,
    }


# ─────────────────────────────────────────────
# Change Detection
# ─────────────────────────────────────────────

def run_change_detection(image_a_b64: str, image_b_b64: str, query: str) -> dict[str, Any]:
    """
    Bi-temporal change detection stub.
    Replace with ChangeFormer / BIT-CD inference.
    """
    return {
        "model": "change-detection",
        "raw_answer": f"[Change Detection stub] Bi-temporal analysis requested for: '{query}'. "
                      "Real change-map generation not yet connected.",
        "confidence": 0.0,
        "supported": True,
        "fallback": True,
        "bounding_boxes": [],
        "masks": [],
        "change_map": "stub-change-map",
        "change_area_km2": None,
        "total_change_pct": None,
    }


# ─────────────────────────────────────────────
# Optical-SAR Fusion
# ─────────────────────────────────────────────

def run_optical_sar_fusion(optical_b64: str, sar_b64: str, query: str) -> dict[str, Any]:
    """
    Optical-SAR fusion stub.
    Replace with FusionNet / DualAttention inference.
    """
    return {
        "model": "optical-sar-fusion",
        "raw_answer": f"[Optical-SAR Fusion stub] Cross-modal fusion requested for: '{query}'. "
                      "Real fusion inference not yet connected.",
        "confidence": 0.0,
        "supported": True,
        "fallback": True,
        "bounding_boxes": [],
        "masks": [],
        "change_map": None,
    }


# ─────────────────────────────────────────────
# Captioning
# ─────────────────────────────────────────────

def run_captioning(image_b64: str) -> dict[str, Any]:
    """
    Remote-sensing captioning stub.
    Replace with BLIP-2 / RS-CapClip inference.
    """
    img = _b64_to_pil(image_b64)
    size_hint = f"{img.width}×{img.height}px" if img else "unknown size"

    return {
        "model": "captioning",
        "raw_answer": f"[Captioning stub] Processed {size_hint} image. "
                      "Real caption generation not yet connected.",
        "confidence": 0.0,
        "supported": True,
        "fallback": True,
        "bounding_boxes": [],
        "masks": [],
        "change_map": None,
    }
