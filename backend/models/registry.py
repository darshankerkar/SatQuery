"""
Predefined specialist model registry for SatQuery AI.
Gemini must ONLY route to models listed here — never invent new ones.
"""
from __future__ import annotations
from typing import Literal, List

ModelId = Literal["vqa", "grounding", "change-detection", "optical-sar-fusion", "captioning"]
TaskType = Literal["vqa", "grounding", "change-detection", "optical-sar-fusion", "captioning", "invalid"]


REGISTRY: dict[str, dict] = {
    "vqa": {
        "id": "vqa",
        "name": "RS-VQA",
        "description": "Remote-sensing visual question answering",
        "supported_tasks": ["vqa"],
        "required_inputs": ["single"],
        "architecture": "RSVQA / CLIP-ViT",
    },
    "grounding": {
        "id": "grounding",
        "name": "RS-Grounding",
        "description": "Visual grounding and object localisation from text queries over satellite imagery",
        "supported_tasks": ["grounding"],
        "required_inputs": ["single"],
        "architecture": "GLIP / GeoGrounding-DINO",
    },
    "change-detection": {
        "id": "change-detection",
        "name": "ChangeFormer",
        "description": "Bi-temporal change detection between two satellite passes",
        "supported_tasks": ["change-detection"],
        "required_inputs": ["bitemporal"],
        "architecture": "ChangeFormer / BIT-CD",
    },
    "optical-sar-fusion": {
        "id": "optical-sar-fusion",
        "name": "OptSAR-Fusion",
        "description": "Cross-modal fusion of optical and SAR imagery for enhanced analysis",
        "supported_tasks": ["optical-sar-fusion"],
        "required_inputs": ["optical-sar"],
        "architecture": "FusionNet / DualAttention",
    },
    "captioning": {
        "id": "captioning",
        "name": "RS-Captioning",
        "description": "Automated natural-language captioning of remote-sensing scenes",
        "supported_tasks": ["captioning"],
        "required_inputs": ["single"],
        "architecture": "BLIP-2 / RS-CapClip",
    },
}

TASK_TO_MODEL: dict[str, str] = {
    "vqa": "vqa",
    "grounding": "grounding",
    "change-detection": "change-detection",
    "optical-sar-fusion": "optical-sar-fusion",
    "captioning": "captioning",
}


def get_model(model_id: str) -> dict | None:
    return REGISTRY.get(model_id)


def list_models() -> List[dict]:
    return list(REGISTRY.values())
