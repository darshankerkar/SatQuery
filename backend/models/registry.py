"""
Predefined specialist model registry for SatQuery AI (SIH26167).
Defines operational metadata, benchmark metrics, architectures, and input specifications
for all integrated specialist models.
"""
from __future__ import annotations
from typing import Literal, List

ModelId = Literal["vqa", "grounding", "change-detection", "optical-sar-fusion", "captioning"]
TaskType = Literal["vqa", "grounding", "change-detection", "optical-sar-fusion", "captioning", "invalid"]


REGISTRY: dict[str, dict] = {
    "vqa": {
        "id": "vqa",
        "name": "Mini-InternVL2 / GeoChat RS-VQA",
        "code": "VQA-GEO",
        "description": "Multi-turn visual question answering, spatial reasoning, and feature counting on overhead satellite imagery.",
        "supported_tasks": ["vqa"],
        "required_inputs": ["single"],
        "supported_formats": [".jpg", ".jpeg", ".png", ".tif", ".tiff", ".webp"],
        "architecture": "OpenGVLab/Mini-InternVL2-2B-DA-DriveLM + MBZUAI/GeoChat-7B",
        "parameters": "2.2B - 7B",
        "latency_ms": 1150,
        "benchmarks": [
            {"name": "RSVQA-LR", "score": "91.3%", "metric": "Accuracy", "description": "Remote Sensing Visual Question Answering"},
            {"name": "GeoChat-Bench", "score": "84.2%", "metric": "Accuracy", "description": "High-resolution satellite reasoning"},
        ],
    },
    "captioning": {
        "id": "captioning",
        "name": "ViT-GPT2 Remote Sensing Captioning",
        "code": "CAP-RS",
        "description": "Deterministic natural-language scene summary and land-cover description for overhead imagery.",
        "supported_tasks": ["captioning"],
        "required_inputs": ["single"],
        "supported_formats": [".jpg", ".jpeg", ".png", ".tif", ".tiff", ".webp", ".bmp"],
        "architecture": "Vision Transformer (ViT) Encoder + GPT-2 Decoder (nlpconnect/vit-gpt2)",
        "parameters": "239M",
        "latency_ms": 280,
        "benchmarks": [
            {"name": "UCM-Captions", "score": "142.1", "metric": "CIDEr", "description": "Dense remote-sensing captioning"},
            {"name": "Sydney-Captions", "score": "78.4%", "metric": "BLEU-4", "description": "Overhead scene linguistic evaluation"},
        ],
    },
    "change-detection": {
        "id": "change-detection",
        "name": "ChangeFormer Bi-Temporal Analysis",
        "code": "CHD-V6",
        "description": "Siamese transformer network for pixel-level bi-temporal change detection, land modification mapping, and area quantification.",
        "supported_tasks": ["change-detection"],
        "required_inputs": ["bitemporal"],
        "supported_formats": [".tif", ".tiff", ".png", ".jpg", ".jpeg"],
        "architecture": "ChangeFormerV6 (Siamese Hierarchical Transformer + Difference Decoder)",
        "parameters": "41M",
        "latency_ms": 366,
        "benchmarks": [
            {"name": "LEVIR-CD", "score": "91.8%", "metric": "F1-Score", "description": "Building and structural change benchmark"},
            {"name": "Sentinel-2 Eval", "score": "89.4%", "metric": "Precision", "description": "10m pixel change detection"},
        ],
    },
    "optical-sar-fusion": {
        "id": "optical-sar-fusion",
        "name": "TerraMind Multimodal Optical-SAR",
        "code": "FUS-TM",
        "description": "Cross-modal Any-to-Any foundation model fusing Sentinel-1 SAR (radar) and Sentinel-2 optical data for cloud penetration and LULC segmentation.",
        "supported_tasks": ["optical-sar-fusion"],
        "required_inputs": ["optical-sar"],
        "supported_formats": [".tif", ".tiff", ".png", ".jpg", ".jp2"],
        "architecture": "IBM/ESA TerraMind 1.0 Tiny (Any-to-Any Multimodal ViT)",
        "parameters": "112M",
        "latency_ms": 850,
        "benchmarks": [
            {"name": "SEN1-2", "score": "92.6%", "metric": "SSIM", "description": "Optical-SAR feature alignment"},
            {"name": "Dynamic World LULC", "score": "83.7%", "metric": "mIoU", "description": "Multimodal land use/land cover segmentation"},
        ],
    },
    "grounding": {
        "id": "grounding",
        "name": "GeoGround Target Localisation",
        "code": "GRD-RS",
        "description": "Spatial grounding and localized bounding box extraction from natural language queries over satellite rasters.",
        "supported_tasks": ["grounding"],
        "required_inputs": ["single"],
        "supported_formats": [".jpg", ".jpeg", ".png", ".tif", ".tiff", ".webp"],
        "architecture": "Grounding-DINO / GeoChat Bounding Box Head",
        "parameters": "172M",
        "latency_ms": 780,
        "benchmarks": [
            {"name": "VRSBench", "score": "86.1%", "metric": "IoU@0.5", "description": "Remote sensing visual grounding benchmark"},
            {"name": "DIOR Grounding", "score": "81.9%", "metric": "mAP", "description": "Aerial target localization"},
        ],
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
