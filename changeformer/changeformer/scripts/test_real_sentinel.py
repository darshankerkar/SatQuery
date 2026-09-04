import os
import sys
import json
import logging
import argparse
import numpy as np
from PIL import Image
import rasterio

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("TestRealSentinel")

# Ensure changeformer package is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from changeformer.inference.engine import ChangeFormerEngine
from changeformer.preprocessing.aligner import BiTemporalSpatialAligner
from changeformer.preprocessing.transforms import defensive_tensor_check, normalize_image_tensor


def test_real_sentinel(
    image1_path: str,
    image2_path: str,
    checkpoint_path: str = "changeformer/checkpoints/best_ckpt.pt",
    output_dir: str = "changeformer/outputs/real_sentinel",
    root_output_dir: str = "outputs",
    image1_date: str = "2024-05-28",
    image2_date: str = "2026-08-21",
    threshold: float = 0.5
):
    print("=" * 70)
    print("SatQuery AI (SIH26167) — Real Sentinel-2 Bi-Temporal Change Detection")
    print("=" * 70)

    if not os.path.isfile(image1_path):
        raise FileNotFoundError(f"Image 1 not found: {image1_path}")
    if not os.path.isfile(image2_path):
        raise FileNotFoundError(f"Image 2 not found: {image2_path}")

    os.makedirs(output_dir, exist_ok=True)
    os.makedirs(root_output_dir, exist_ok=True)

    # 1. Inspect and align geospatial pair
    print(f"\n[1/5] Inspecting & validating geospatial alignment for T1 and T2:")
    print(f"      Image 1 (T1): {image1_path}")
    print(f"      Image 2 (T2): {image2_path}")

    aligner = BiTemporalSpatialAligner()
    rgb1_np, rgb2_np, align_report = aligner.read_and_harmonize_rgb(image1_path, image2_path, target_size=256)

    pixel_res = align_report.get("pixel_resolution_m", 10.0)
    print(f"      CRS Match:       {align_report['crs_match']} (CRS: {align_report['t1']['crs']})")
    print(f"      Spatial Overlap: {align_report['has_overlap']}")
    print(f"      Resolution:      {pixel_res} m/pixel")

    # Save original T1 and T2 visual previews
    t1_preview_path = os.path.join(output_dir, "original_t1.png")
    t2_preview_path = os.path.join(output_dir, "original_t2.png")
    Image.fromarray(rgb1_np.astype(np.uint8)).save(t1_preview_path)
    Image.fromarray(rgb2_np.astype(np.uint8)).save(t2_preview_path)
    Image.fromarray(rgb1_np.astype(np.uint8)).save(os.path.join(root_output_dir, "original_t1.png"))
    Image.fromarray(rgb2_np.astype(np.uint8)).save(os.path.join(root_output_dir, "original_t2.png"))

    # 2. Defensive tensor validation
    print(f"\n[2/5] Defensive tensor validation & normalization:")
    import torch
    import torchvision.transforms.functional as TF

    t1_t = TF.to_tensor(Image.fromarray(rgb1_np.astype(np.uint8)))
    t2_t = TF.to_tensor(Image.fromarray(rgb2_np.astype(np.uint8)))

    t1_clean = defensive_tensor_check(t1_t, name="Sentinel2_T1")
    t2_clean = defensive_tensor_check(t2_t, name="Sentinel2_T2")

    t1_norm = normalize_image_tensor(t1_clean).unsqueeze(0)
    t2_norm = normalize_image_tensor(t2_clean).unsqueeze(0)

    # 3. Initialize Model and Run Inference
    print(f"\n[3/5] Loading ChangeFormerV6 and executing GPU inference (threshold={threshold})...")
    engine = ChangeFormerEngine(checkpoint_path=checkpoint_path)

    result = engine.infer_pair(rgb1_np, rgb2_np, pixel_resolution_m=pixel_res, threshold=threshold)

    mask = result["mask"]
    overlay = result["overlay"]
    stats = result["statistics"]
    metrics = result["metrics"]

    # 4. Display Results & Calculations
    print(f"\n[4/5] Detection Results & Computed Physical Statistics:")
    print(f"      Hardware Device:         {metrics['device']}")
    print(f"      Inference Latency:       {metrics['inference_time_ms']} ms")
    if "cuda_peak_mb" in metrics:
        print(f"      Peak GPU VRAM:           {metrics['cuda_peak_mb']} MB")
        print(f"      Allocated GPU VRAM:      {metrics['cuda_allocated_mb']} MB")
    print(f"      Total Grid Pixels:       {stats['total_pixels']}")
    print(f"      Detected Changed Pixels: {stats['changed_pixels']}")
    print(f"      Unchanged Pixels:        {stats['unchanged_pixels']}")
    print(f"      Changed Percentage:      {stats['changed_percentage']} %")
    print(f"      Ground Pixel Resolution: {stats['pixel_resolution_m']} m")
    print(f"      Changed Surface Area:    {stats['changed_area_m2']:,.2f} m²")
    print(f"      Changed Area (Hectares): {stats['changed_area_hectares']} ha")
    print(f"      Mean Change Confidence:  {stats['mean_change_confidence']}")

    # 5. Save Artifacts & SIH-Compatible Result
    print(f"\n[5/5] Exporting outputs and structured SIH26167 payload...")
    mask_file = os.path.join(output_dir, "change_mask.png")
    overlay_file = os.path.join(output_dir, "change_overlay.png")
    stats_file = os.path.join(output_dir, "change_statistics.json")
    metrics_file = os.path.join(output_dir, "inference_metrics.json")
    sih_file = os.path.join(output_dir, "sih_result.json")

    Image.fromarray(mask).save(mask_file)
    Image.fromarray(overlay).save(overlay_file)
    with open(stats_file, "w") as f:
        json.dump(stats, f, indent=2)
    with open(metrics_file, "w") as f:
        json.dump(metrics, f, indent=2)

    # Also mirror directly into root outputs/ as requested by prompt
    Image.fromarray(mask).save(os.path.join(root_output_dir, "change_mask.png"))
    Image.fromarray(overlay).save(os.path.join(root_output_dir, "change_overlay.png"))
    with open(os.path.join(root_output_dir, "change_statistics.json"), "w") as f:
        json.dump(stats, f, indent=2)
    with open(os.path.join(root_output_dir, "inference_metrics.json"), "w") as f:
        json.dump(metrics, f, indent=2)

    # Standardized SIH26167 query routing format
    sih_payload = {
        "task": "change_detection",
        "model": "ChangeFormer",
        "checkpoint": "LEVIR-CD Pretrained ChangeFormerV6",
        "image_1_date": image1_date,
        "image_2_date": image2_date,
        "changed_percentage": stats["changed_percentage"],
        "changed_area_m2": stats.get("changed_area_m2"),
        "changed_area_hectares": stats.get("changed_area_hectares"),
        "change_mask": mask_file,
        "overlay": overlay_file,
        "confidence": stats.get("mean_change_confidence"),
        "inference_time_ms": metrics["inference_time_ms"],
        "gpu_memory_mb": metrics.get("cuda_peak_mb", 0.0)
    }

    with open(sih_file, "w") as f:
        json.dump(sih_payload, f, indent=2)
    with open(os.path.join(root_output_dir, "sih_result.json"), "w") as f:
        json.dump(sih_payload, f, indent=2)

    print(f"      Saved: {mask_file}")
    print(f"      Saved: {overlay_file}")
    print(f"      Saved: {stats_file}")
    print(f"      Saved: {metrics_file}")
    print(f"      Saved: {sih_file}")
    print("=" * 70)
    print("SENTINEL-2 BI-TEMPORAL CHANGE DETECTION PIPELINE SUCCEEDED!")
    print("=" * 70)
    return sih_payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Test Real Sentinel-2 Bi-Temporal Change Detection")
    parser.add_argument("--image1", default="changeformer/data/real/sentinel2_time1.tif", help="Path to Time 1 GeoTIFF")
    parser.add_argument("--image2", default="changeformer/data/real/sentinel2_time2.tif", help="Path to Time 2 GeoTIFF")
    parser.add_argument("--checkpoint", default="changeformer/checkpoints/best_ckpt.pt", help="Path to best_ckpt.pt")
    parser.add_argument("--output_dir", default="changeformer/outputs/real_sentinel", help="Output directory")
    parser.add_argument("--date1", default="2024-05-28", help="Acquisition date for Image 1")
    parser.add_argument("--date2", default="2026-08-21", help="Acquisition date for Image 2")
    parser.add_argument("--threshold", type=float, default=0.15, help="Change probability threshold (default 0.15 for satellite transfer)")
    args = parser.parse_args()

    test_real_sentinel(
        image1_path=args.image1,
        image2_path=args.image2,
        checkpoint_path=args.checkpoint,
        output_dir=args.output_dir,
        image1_date=args.date1,
        image2_date=args.date2,
        threshold=args.threshold
    )
