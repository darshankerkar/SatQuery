"""
Configuration settings for SatQuery AI Standalone Captioning Model.
Configured for lightweight execution on RTX 3050 and CPU fallback.
"""
from dataclasses import dataclass
import os
import torch


@dataclass
class CaptioningConfig:
    # Model identifier from Hugging Face
    model_name_or_path: str = "nlpconnect/vit-gpt2-image-captioning"

    # Local cache/download directory (inside this module)
    local_models_dir: str = os.path.join(os.path.dirname(__file__), "models")

    # Generation parameters (tuned for concise, accurate description)
    max_length: int = 32
    num_beams: int = 4
    temperature: float = 1.0
    repetition_penalty: float = 1.2

    # Hardware & precision settings (optimized for RTX 3050)
    device: str = "cuda" if torch.cuda.is_available() else "cpu"
    # Use float16 on CUDA to minimize VRAM usage, float32 on CPU
    torch_dtype: torch.dtype = torch.float16 if torch.cuda.is_available() else torch.float32

    # Supported image formats
    supported_formats: tuple = (
        ".jpg",
        ".jpeg",
        ".png",
        ".webp",
        ".bmp",
        ".tif",
        ".tiff",
    )


# Global default configuration instance
DEFAULT_CONFIG = CaptioningConfig()
