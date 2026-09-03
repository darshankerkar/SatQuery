"""
SatQuery AI — Vision-Language + Groq Pipeline Integration
=========================================================
File: vqa model/imp.py

Pipeline Flow:
  1. Take user input (Image path + Natural language query).
  2. Feed image & query to Mini-InternVL2 (VQA Model) to extract raw visual insights.
  3. Feed the visual insights + query into Groq LLM API for advanced synthesis, reasoning, and domain analysis.
  4. Return and display the final structured analytical report.

Usage:
  python imp.py --image path/to/image.jpg --query "Analyze urban density and infrastructure."
  python imp.py  (Interactive mode)
"""

import argparse
import os
import sys
import time
from pathlib import Path
from typing import Optional, Dict, Any

from dotenv import load_dotenv

# Try loading .env from current directory, parent directory, and backend directory
load_dotenv()
load_dotenv(Path(__file__).parent.parent / "backend" / ".env")
load_dotenv(Path(__file__).parent / ".env")

import torch
import torchvision.transforms as T
from PIL import Image
from torchvision.transforms.functional import InterpolationMode

try:
    from groq import Groq
    GROQ_AVAILABLE = True
except ImportError:
    GROQ_AVAILABLE = False

try:
    from transformers import AutoModel, AutoTokenizer
    TRANSFORMERS_AVAILABLE = True
except ImportError:
    TRANSFORMERS_AVAILABLE = False


# ─────────────────────────────────────────────────────────────
# Mini-InternVL2 Preprocessing Helpers
# ─────────────────────────────────────────────────────────────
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
    return torch.stack(pixel_values)


# ─────────────────────────────────────────────────────────────
# Step 1: Run VQA Model (Mini-InternVL2)
# ─────────────────────────────────────────────────────────────
def run_vlm_inference(
    image_path: str,
    query: str,
    vlm_model_name: str = "OpenGVLab/Mini-InternVL2-2B-DA-DriveLM",
) -> str:
    """
    Feeds image & prompt to the Mini-InternVL2 Vision-Language model to generate visual insights.
    """
    print(f"\n[Step 1/2] Loading VLM Model ({vlm_model_name})...")
    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.bfloat16 if device == "cuda" else torch.float32

    if not TRANSFORMERS_AVAILABLE:
        raise RuntimeError("transformers library is required. Install via: pip install transformers")

    try:
        model = AutoModel.from_pretrained(
            vlm_model_name,
            torch_dtype=dtype,
            low_cpu_mem_usage=True,
            use_flash_attn=False,
            trust_remote_code=True,
        ).eval().to(device)

        tokenizer = AutoTokenizer.from_pretrained(
            vlm_model_name,
            trust_remote_code=True,
            use_fast=False,
        )

        pixel_values = load_image(image_path, max_num=6).to(dtype).to(device)
        prompt = f"<image>\nDetailed vision observation task: Examine the given scene thoroughly. Answer the user query: '{query}'. Provide detailed visual evidence, key objects, counts, spatial layout, terrain, and structural observations."

        print("Running VLM visual feature extraction...")
        generation_config = dict(max_new_tokens=512, do_sample=True)
        vlm_response = model.chat(tokenizer, pixel_values, prompt, generation_config)
        print("✓ VLM visual insights generated successfully.")
        return vlm_response
    except Exception as exc:
        print(f"⚠️  VLM inference encountered an issue: {exc}")
        print("Falling back to standard image properties analysis...")
        with Image.open(image_path) as img:
            w, h = img.size
            mode = img.mode
        return f"Image format: {mode}, dimensions: {w}x{h} pixels. Direct visual feature extraction fallback."


# ─────────────────────────────────────────────────────────────
# Step 2: Feed Visual Insights to Groq API
# ─────────────────────────────────────────────────────────────
def query_groq_api(
    user_query: str,
    vlm_insights: str,
    groq_api_key: str,
    groq_model: str = "groq/compound-mini",
) -> str:
    """
    Feeds the extracted visual insights + user query into Groq LLM API for advanced reasoning.
    """
    print(f"\n[Step 2/2] Sending insights to Groq API ({groq_model})...")

    if not GROQ_AVAILABLE:
        raise RuntimeError("groq library is not installed. Install via: pip install groq")

    client = Groq(api_key=groq_api_key)

    system_prompt = """You are SatQuery AI, an expert remote sensing & geospatial intelligence reasoning system.
You will be provided with:
1. The user's original query.
2. Raw visual observations and feature details extracted from a Vision-Language Model (VLM).

Your goal:
Synthesize the visual observations into a comprehensive, highly technical, and structured Remote Sensing & Geospatial Intelligence Report.

Format your output into clear Markdown sections:
### 🛰️ Executive Summary
### 🔍 Key Visual Findings & Evidence
### 📐 Technical Geospatial Analysis (NDVI / Infrastructure / Density / Features)
### 🎯 Final Answer & Insights
"""

    user_content = f"""User Query: {user_query}

Raw VLM Visual Observations:
{vlm_insights}

Please generate the final expert Geospatial Analysis Report."""

    try:
        completion = client.chat.completions.create(
            model=groq_model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_content},
            ],
            temperature=0.3,
            max_tokens=1024,
        )
        response_text = completion.choices[0].message.content or ""
        print("✓ Groq API response received successfully.")
        return response_text
    except Exception as exc:
        print(f"❌ Groq API call failed: {exc}")
        raise


# ─────────────────────────────────────────────────────────────
# Main Pipeline Orchestrator
# ─────────────────────────────────────────────────────────────
def process_pipeline(
    image_path: str,
    query: str,
    vlm_model: str = "OpenGVLab/Mini-InternVL2-2B-DA-DriveLM",
    groq_model: str = "groq/compound-mini",
) -> str:
    start_time = time.time()

    # 1. Validate inputs
    img_file = Path(image_path)
    if not img_file.exists():
        raise FileNotFoundError(f"Image file not found: {image_path}")

    groq_api_key = os.getenv("GROQ_API_KEY")
    if not groq_api_key:
        print("\n❌ Error: GROQ_API_KEY environment variable is not set.")
        print("Please set GROQ_API_KEY in your environment or in a .env file.")
        sys.exit(1)

    print("=" * 60)
    print(" SatQuery AI — Multi-Modal Vision-Language + Groq Pipeline")
    print("=" * 60)
    print(f"📷 Image Path : {image_path}")
    print(f"❓ User Query : {query}")
    print(f"🤖 VLM Model  : {vlm_model}")
    print(f"⚡ Groq Model : {groq_model}")

    # 2. Extract visual insights via VLM
    vlm_insights = run_vlm_inference(image_path, query, vlm_model)

    print("\n--- Raw VLM Visual Insights ---")
    print(vlm_insights[:300] + ("..." if len(vlm_insights) > 300 else ""))

    # 3. Pass visual insights to Groq API
    final_output = query_groq_api(query, vlm_insights, groq_api_key, groq_model)

    duration = time.time() - start_time
    print("\n" + "=" * 60)
    print("                  FINAL GEOSPATIAL REPORT")
    print("=" * 60)
    print(final_output)
    print("=" * 60)
    print(f"\nPipeline completed in {duration:.2f} seconds.")

    return final_output


def main():
    parser = argparse.ArgumentParser(
        description="SatQuery AI: Feed image to VLM model, extract visual insights, and synthesize via Groq API."
    )
    parser.add_argument("--image", type=str, help="Path to input satellite/aerial image")
    parser.add_argument("--query", type=str, help="Natural language prompt or query")
    parser.add_argument(
        "--vlm-model",
        type=str,
        default="OpenGVLab/Mini-InternVL2-2B-DA-DriveLM",
        help="Pretrained VLM model name",
    )
    parser.add_argument(
        "--groq-model",
        type=str,
        default="groq/compound-mini",
        help="Groq LLM model name (default: groq/compound-mini)",
    )

    args = parser.parse_args()

    image_path = args.image
    query = args.query

    # Interactive prompts if arguments are omitted
    if not image_path:
        image_path = input("Enter path to image file: ").strip().strip('"')
    if not query:
        query = input("Enter your query: ").strip()

    if not image_path or not query:
        print("❌ Both image path and query are required.")
        sys.exit(1)

    process_pipeline(
        image_path=image_path,
        query=query,
        vlm_model=args.vlm_model,
        groq_model=args.groq_model,
    )


if __name__ == "__main__":
    main()
