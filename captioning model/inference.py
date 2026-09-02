"""
Inference engine for SatQuery AI Captioning Specialist.
Accepts an image path or PIL image, validates format, runs deterministic inference,
and returns clean caption strings.
"""
import os
import logging
from typing import Union
from PIL import Image, UnidentifiedImageError
import torch

from config import CaptioningConfig, DEFAULT_CONFIG
from model import CaptioningModelManager

logger = logging.getLogger(__name__)


def preprocess_image(image_input: Union[str, Image.Image], config: CaptioningConfig = DEFAULT_CONFIG) -> Image.Image:
    """
    Validates and standardizes input images into RGB PIL.Image format.
    """
    if isinstance(image_input, str):
        if not os.path.exists(image_input):
            raise FileNotFoundError(f"Image file not found at path: {image_input}")

        ext = os.path.splitext(image_input)[1].lower()
        if ext not in config.supported_formats:
            raise ValueError(
                f"Unsupported image format '{ext}'. Supported formats: {config.supported_formats}"
            )

        try:
            image = Image.open(image_input)
            image.load()  # Force load to catch corrupted image files
        except (UnidentifiedImageError, OSError) as e:
            raise ValueError(f"Corrupted or unreadable image file: {str(e)}") from e
    elif isinstance(image_input, Image.Image):
        image = image_input
    else:
        raise TypeError(f"Expected image path (str) or PIL.Image, got {type(image_input)}")

    # Convert to RGB (handles RGBA, grayscale, or multi-band GeoTIFFs converted to PIL)
    if image.mode != "RGB":
        image = image.convert("RGB")

    return image


def generate_caption(
    image_input: Union[str, Image.Image],
    config: CaptioningConfig = DEFAULT_CONFIG,
) -> str:
    """
    Generates a natural-language descriptive caption for a remote-sensing / satellite image.

    Parameters:
        image_input: File path (str) or loaded PIL.Image instance.
        config: Optional custom CaptioningConfig.

    Returns:
        Clean string caption describing the scene.
    """
    # 1. Validate & preprocess input
    image = preprocess_image(image_input, config)

    # 2. Get singleton model instance
    manager = CaptioningModelManager.get_instance(config)
    model, processor, tokenizer = manager.load_model()

    # 3. Extract features & move to target device
    try:
        pixel_values = processor(images=image, return_tensors="pt").pixel_values
        pixel_values = pixel_values.to(
            device=manager.device,
            dtype=config.torch_dtype,
        )
    except Exception as e:
        raise RuntimeError(f"Image preprocessing failed during feature extraction: {str(e)}") from e

    # 4. Perform deterministic generation under torch.inference_mode
    with torch.inference_mode():
        output_ids = model.generate(
            pixel_values,
            max_length=config.max_length,
            num_beams=config.num_beams,
            repetition_penalty=config.repetition_penalty,
            early_stopping=True,
        )

    # 5. Decode generated token IDs
    caption = tokenizer.decode(output_ids[0], skip_special_tokens=True).strip()

    # Capitalize first letter for presentation
    if caption:
        caption = caption[0].upper() + caption[1:]

    return caption
