"""
Mini-InternVL2 Test Script — SatQuery AI
=========================================
Standalone Python script to download, load, and test the Mini-InternVL2 Vision-Language model
(OpenGVLab/Mini-InternVL2-2B-DA-DriveLM or OpenGVLab/Mini-InternVL2-1B-DA-Drivelm).

Usage:
    python test_mini_internvl2.py --image path/to/image.jpg --query "Describe this scene."
    python test_mini_internvl2.py --help
"""

import argparse
import sys
import time
from pathlib import Path
from typing import Optional

import torch
import torchvision.transforms as T
from PIL import Image
from torchvision.transforms.functional import InterpolationMode
from transformers import AutoModel, AutoTokenizer

IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)


def build_transform(input_size: int = 448):
    return T.Compose([
        T.Lambda(lambda img: img.convert("RGB") if img.mode != "RGB" else img),
        T.Resize((input_size, input_size), interpolation=InterpolationMode.BICUBIC),
        T.ToTensor(),
        T.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
    ])


def find_closest_aspect_ratio(
    aspect_ratio: float,
    target_ratios: list[tuple[int, int]],
    width: int,
    height: int,
    image_size: int,
) -> tuple[int, int]:
    best_ratio_diff = float("inf")
    best_ratio = (1, 1)
    area = width * height
    for ratio in target_ratios:
        target_aspect_ratio = ratio[0] / ratio[1]
        ratio_diff = abs(aspect_ratio - target_aspect_ratio)
        if ratio_diff < best_ratio_diff:
            best_ratio_diff = ratio_diff
            best_ratio = ratio
        elif ratio_diff == best_ratio_diff:
            if area > 0.5 * image_size * image_size * ratio[0] * ratio[1]:
                best_ratio = ratio
    return best_ratio


def dynamic_preprocess(
    image: Image.Image,
    min_num: int = 1,
    max_num: int = 12,
    image_size: int = 448,
    use_thumbnail: bool = True,
) -> list[Image.Image]:
    orig_width, orig_height = image.size
    aspect_ratio = orig_width / orig_height

    target_ratios = set(
        (i, j)
        for n in range(min_num, max_num + 1)
        for i in range(1, n + 1)
        for j in range(1, n + 1)
        if i * j <= max_num and i * j >= min_num
    )
    target_ratios = sorted(target_ratios, key=lambda x: x[0] * x[1])

    target_aspect_ratio = find_closest_aspect_ratio(
        aspect_ratio, target_ratios, orig_width, orig_height, image_size
    )

    target_width = image_size * target_aspect_ratio[0]
    target_height = image_size * target_aspect_ratio[1]
    blocks = target_aspect_ratio[0] * target_aspect_ratio[1]

    resized_img = image.resize((target_width, target_height))
    processed_images = []
    for i in range(blocks):
        box = (
            (i % (target_width // image_size)) * image_size,
            (i // (target_width // image_size)) * image_size,
            ((i % (target_width // image_size)) + 1) * image_size,
            ((i // (target_width // image_size)) + 1) * image_size,
        )
        split_img = resized_img.crop(box)
        processed_images.append(split_img)
    assert len(processed_images) == blocks
    if use_thumbnail and len(processed_images) != 1:
        thumbnail_img = image.resize((image_size, image_size))
        processed_images.append(thumbnail_img)
    return processed_images


def load_image(image_path: str, input_size: int = 448, max_num: int = 12) -> torch.Tensor:
    image = Image.open(image_path).convert("RGB")
    transform = build_transform(input_size=input_size)
    images = dynamic_preprocess(image, image_size=input_size, use_thumbnail=True, max_num=max_num)
    pixel_values = [transform(img) for img in images]
    pixel_values = torch.stack(pixel_values)
    return pixel_values


def run_test(
    model_name: str,
    image_path: str,
    query: str,
    max_num_tiles: int = 12,
    max_new_tokens: int = 512,
):
    print("=" * 60)
    print("      Mini-InternVL2 Model Test Script")
    print("=" * 60)
    print(f"Model Path  : {model_name}")
    print(f"Image File  : {image_path}")
    print(f"User Query  : {query}")

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Device      : {device.upper()}")

    if device == "cpu":
        print("[WARN] Warning: CUDA GPU not detected. CPU inference may be slow.")
        dtype = torch.float32
    else:
        gpu_name = torch.cuda.get_device_name(0)
        vram = round(torch.cuda.get_device_properties(0).total_memory / 1e9, 2)
        print(f"GPU         : {gpu_name} ({vram} GB VRAM)")
        dtype = torch.bfloat16

    print("\nLoading model & tokenizer (downloading weights if not cached)...")
    start_time = time.time()

    try:
        model = AutoModel.from_pretrained(
            model_name,
            torch_dtype=dtype,
            low_cpu_mem_usage=True,
            use_flash_attn=False,
            trust_remote_code=True,
        ).eval().to(device)

        tokenizer = AutoTokenizer.from_pretrained(
            model_name,
            trust_remote_code=True,
            use_fast=False,
        )
    except Exception as e:
        print(f"[ERROR] Failed to load model '{model_name}': {e}")
        sys.exit(1)

    load_duration = time.time() - start_time
    print(f"[OK] Model loaded in {load_duration:.2f} seconds.")

    print("\nProcessing image...")
    try:
        pixel_values = load_image(image_path, max_num=max_num_tiles).to(dtype).to(device)
    except Exception as e:
        print(f"[ERROR] Failed to load or preprocess image '{image_path}': {e}")
        sys.exit(1)

    prompt = f"<image>\n{query}"
    generation_config = dict(max_new_tokens=max_new_tokens, do_sample=True)

    print("\nRunning inference...")
    inf_start = time.time()
    try:
        response = model.chat(tokenizer, pixel_values, prompt, generation_config)
    except Exception as e:
        print(f"[ERROR] Inference failed: {e}")
        sys.exit(1)

    inf_duration = time.time() - inf_start

    print("\n" + "=" * 60)
    print("                  MODEL RESPONSE")
    print("=" * 60)
    print(response)
    print("=" * 60)
    print(f"Inference completed in {inf_duration:.2f} seconds.")
    if device == "cuda":
        mem_used = torch.cuda.memory_allocated() / 1e9
        print(f"GPU memory used: {mem_used:.2f} GB")


def main():
    parser = argparse.ArgumentParser(
        description="Test Mini-InternVL2 Vision-Language model on an image query."
    )
    parser.add_argument(
        "--model",
        type=str,
        default="OpenGVLab/Mini-InternVL2-2B-DA-DriveLM",
        help="HuggingFace model repo or local path (default: OpenGVLab/Mini-InternVL2-2B-DA-DriveLM)",
    )
    parser.add_argument(
        "--image",
        type=str,
        required=True,
        help="Path to input image (JPEG / PNG)",
    )
    parser.add_argument(
        "--query",
        type=str,
        default="Describe this image in detail and highlight key features.",
        help="Question or prompt for the model",
    )
    parser.add_argument(
        "--max-tiles",
        type=int,
        default=12,
        help="Maximum tile count for dynamic image preprocessing (default: 12)",
    )
    parser.add_argument(
        "--max-tokens",
        type=int,
        default=512,
        help="Maximum new tokens to generate (default: 512)",
    )

    args = parser.parse_args()

    image_file = Path(args.image)
    if not image_file.exists():
        print(f"[ERROR] Error: Image file '{args.image}' does not exist.")
        sys.exit(1)

    run_test(
        model_name=args.model,
        image_path=str(image_file),
        query=args.query,
        max_num_tiles=args.max_tiles,
        max_new_tokens=args.max_tokens,
    )


if __name__ == "__main__":
    main()
