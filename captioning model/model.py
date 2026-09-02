"""
Model loader and memory manager for ViT-GPT2 Image Captioning.
Implements lazy-loading and singleton management to conserve RTX 3050 VRAM.
"""
import logging
import os
from typing import Optional, Tuple
import torch
from transformers import (
    AutoTokenizer,
    VisionEncoderDecoderModel,
    ViTImageProcessor,
)

from config import CaptioningConfig, DEFAULT_CONFIG

logger = logging.getLogger(__name__)


class CaptioningModelManager:
    """
    Singleton manager for ViT-GPT2 image captioning model.
    Prevents multiple copies from consuming GPU memory simultaneously.
    """

    _instance: Optional["CaptioningModelManager"] = None

    def __init__(self, config: CaptioningConfig = DEFAULT_CONFIG):
        self.config = config
        self.model: Optional[VisionEncoderDecoderModel] = None
        self.processor: Optional[ViTImageProcessor] = None
        self.tokenizer: Optional[AutoTokenizer] = None
        self.device = torch.device(self.config.device)

    @classmethod
    def get_instance(cls, config: CaptioningConfig = DEFAULT_CONFIG) -> "CaptioningModelManager":
        if cls._instance is None:
            cls._instance = cls(config)
        return cls._instance

    def load_model(self) -> Tuple[VisionEncoderDecoderModel, ViTImageProcessor, AutoTokenizer]:
        """
        Loads the ViT-GPT2 model, image feature extractor, and tokenizer.
        Reuses existing loaded instances in memory if already initialized.
        """
        if self.model is not None and self.processor is not None and self.tokenizer is not None:
            return self.model, self.processor, self.tokenizer

        logger.info("Initializing ViT-GPT2 Image Captioning Model on device: %s...", self.device)
        os.makedirs(self.config.local_models_dir, exist_ok=True)

        try:
            # Load feature extractor and tokenizer
            self.processor = ViTImageProcessor.from_pretrained(
                self.config.model_name_or_path,
                cache_dir=self.config.local_models_dir,
            )
            self.tokenizer = AutoTokenizer.from_pretrained(
                self.config.model_name_or_path,
                cache_dir=self.config.local_models_dir,
            )

            # Load model with specific dtype to minimize VRAM footprint (float16 on CUDA)
            self.model = VisionEncoderDecoderModel.from_pretrained(
                self.config.model_name_or_path,
                torch_dtype=self.config.torch_dtype,
                cache_dir=self.config.local_models_dir,
            )

            self.model.to(self.device)
            self.model.eval()

            logger.info("ViT-GPT2 Image Captioning Model successfully loaded into memory.")
            return self.model, self.processor, self.tokenizer

        except Exception as e:
            logger.error("Failed to load ViT-GPT2 Captioning Model: %s", str(e))
            self.unload_model()
            raise RuntimeError(f"Captioning model loading failed: {str(e)}") from e

    def unload_model(self) -> None:
        """
        Unloads model tensors from memory and clears CUDA cache if necessary.
        """
        if self.model is not None:
            del self.model
            self.model = None
        if self.processor is not None:
            del self.processor
            self.processor = None
        if self.tokenizer is not None:
            del self.tokenizer
            self.tokenizer = None

        if torch.cuda.is_available():
            torch.cuda.empty_cache()
        logger.info("ViT-GPT2 model unloaded and cache cleared.")
