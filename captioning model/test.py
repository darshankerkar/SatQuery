"""
Standalone test script for SatQuery AI Captioning Model.
Evaluates ViT-GPT2 on a sample satellite/remote-sensing image without FastAPI.
"""
import os
import sys
import time
from PIL import Image, ImageDraw
import torch

# Ensure local module directory is in python path
current_dir = os.path.dirname(os.path.abspath(__file__))
if current_dir not in sys.path:
    sys.path.insert(0, current_dir)

from config import DEFAULT_CONFIG
from inference import generate_caption


def create_mock_satellite_sample(output_path: str) -> str:
    """
    Creates a synthetic aerial/coastal mock satellite image if none exists.
    """
    img = Image.new("RGB", (384, 384), color=(30, 60, 110))  # Water blue
    draw = ImageDraw.Draw(img)
    # Coastal landmass / terrain
    draw.polygon([(0, 150), (200, 100), (384, 250), (384, 384), (0, 384)], fill=(120, 140, 90))
    # Urban built-up grid & docks
    draw.rectangle([50, 200, 180, 300], fill=(160, 160, 160))
    draw.rectangle([70, 150, 90, 210], fill=(90, 90, 90))
    # Docked vessel
    draw.ellipse([210, 130, 270, 150], fill=(220, 220, 220))
    img.save(output_path)
    return output_path


def main():
    print("=" * 65)
    print(" SatQuery AI — Standalone Captioning Model Test")
    print("=" * 65)

    # 1. Device and Hardware Diagnostics
    cuda_available = torch.cuda.is_available()
    device_name = torch.cuda.get_device_name(0) if cuda_available else "CPU"
    print(f"[*] Hardware Execution Device : {device_name}")
    print(f"[*] CUDA Acceleration Enabled : {cuda_available}")
    if cuda_available:
        print(f"[*] Initial VRAM Allocated    : {torch.cuda.memory_allocated() / (1024**2):.2f} MB")
        print(f"[*] Initial VRAM Reserved     : {torch.cuda.memory_reserved() / (1024**2):.2f} MB")

    # 2. Prepare Test Sample Image
    sample_img_path = os.path.join(current_dir, "sample_satellite.jpg")
    if not os.path.exists(sample_img_path):
        print(f"[*] Generating test satellite scene: {sample_img_path}")
        create_mock_satellite_sample(sample_img_path)
    else:
        print(f"[*] Found existing sample image: {sample_img_path}")

    # 3. Execute Captioning Inference
    print(f"[*] Running model inference on: {os.path.basename(sample_img_path)}...")
    start_time = time.perf_counter()

    try:
        caption = generate_caption(sample_img_path)
        inference_time_ms = (time.perf_counter() - start_time) * 1000

        print("\n" + "-" * 65)
        print(" RESULTS")
        print("-" * 65)
        print(f"  Generated Caption : \"{caption}\"")
        print(f"  Inference Time    : {inference_time_ms:.2f} ms ({inference_time_ms / 1000:.2f}s)")
        print(f"  Target Hardware   : {DEFAULT_CONFIG.device.upper()} ({DEFAULT_CONFIG.torch_dtype})")
        if cuda_available:
            print(f"  Active VRAM Usage : {torch.cuda.memory_allocated() / (1024**2):.2f} MB")
        print("-" * 65)
        print("Test completed successfully.")

    except Exception as e:
        print(f"\n[!] Test Failed with error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
