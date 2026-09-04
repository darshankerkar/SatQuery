import os
import sys
import json
import argparse
import numpy as np
from PIL import Image

# Ensure changeformer package is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from changeformer.inference.engine import ChangeFormerEngine


def run_demo(
    sample_name: str = "test_77_0512_0256.png",
    checkpoint_path: str = "changeformer/checkpoints/best_ckpt.pt",
    output_dir: str = "changeformer/outputs/demo",
    data_dir: str = "changeformer/data/sample"
):
    print("=" * 65)
    print("SatQuery AI (SIH26167) — Official ChangeFormer Demo Validation")
    print("=" * 65)

    img1_path = os.path.join(data_dir, "A", sample_name)
    img2_path = os.path.join(data_dir, "B", sample_name)
    label_path = os.path.join(data_dir, "label", sample_name)

    if not os.path.isfile(img1_path) or not os.path.isfile(img2_path):
        raise FileNotFoundError(f"Sample images not found for {sample_name} in {data_dir}")

    os.makedirs(output_dir, exist_ok=True)
    os.makedirs("outputs", exist_ok=True)

    print(f"[1/4] Initializing ChangeFormer Engine with checkpoint: {checkpoint_path}")
    engine = ChangeFormerEngine(checkpoint_path=checkpoint_path)

    print(f"[2/4] Running bi-temporal inference on LEVIR-CD pair: {sample_name}")
    print(f"      T1 Image: {img1_path}")
    print(f"      T2 Image: {img2_path}")
    
    # LEVIR-CD has 0.5m spatial resolution
    result = engine.infer_pair(img1_path, img2_path, pixel_resolution_m=0.5)

    mask = result["mask"]
    overlay = result["overlay"]
    stats = result["statistics"]
    metrics = result["metrics"]

    # If ground truth label is present, compute evaluation metrics
    eval_metrics = {}
    if os.path.isfile(label_path):
        gt = np.array(Image.open(label_path).convert("L"))
        gt_binary = (gt > 128).astype(np.uint8)
        pred_binary = (mask > 128).astype(np.uint8)

        tp = np.sum((pred_binary == 1) & (gt_binary == 1))
        fp = np.sum((pred_binary == 1) & (gt_binary == 0))
        fn = np.sum((pred_binary == 0) & (gt_binary == 1))
        tn = np.sum((pred_binary == 0) & (gt_binary == 0))

        precision = float(tp / (tp + fp)) if (tp + fp) > 0 else 0.0
        recall = float(tp / (tp + fn)) if (tp + fn) > 0 else 0.0
        f1 = float(2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
        accuracy = float((tp + tn) / (tp + fp + fn + tn)) if (tp + fp + fn + tn) > 0 else 0.0

        eval_metrics = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1, 4),
            "accuracy": round(accuracy, 4),
        }
        Image.fromarray(gt).save(os.path.join(output_dir, "ground_truth.png"))

    print("\n[3/4] Inference Results & Metrics:")
    print(f"      Device:               {metrics.get('device')}")
    print(f"      Inference Time:       {metrics.get('inference_time_ms')} ms")
    print(f"      Model Load Time:      {metrics.get('model_load_time_s')} s")
    if "cuda_peak_mb" in metrics:
        print(f"      Peak CUDA Memory:     {metrics.get('cuda_peak_mb')} MB")
        print(f"      Allocated CUDA:       {metrics.get('cuda_allocated_mb')} MB")
    print(f"      Total Pixels:         {stats.get('total_pixels')}")
    print(f"      Changed Pixels:       {stats.get('changed_pixels')}")
    print(f"      Changed Percentage:   {stats.get('changed_percentage')} %")
    if "changed_area_m2" in stats:
        print(f"      Changed Area (m²):    {stats.get('changed_area_m2')} m²")
        print(f"      Changed Area (ha):    {stats.get('changed_area_hectares')} ha")
    if eval_metrics:
        print(f"      F1 Score:             {eval_metrics.get('f1_score')}")
        print(f"      Precision / Recall:   {eval_metrics.get('precision')} / {eval_metrics.get('recall')}")

    print(f"\n[4/4] Saving visualization and artifacts to {output_dir}...")
    mask_path = os.path.join(output_dir, "change_mask.png")
    overlay_path = os.path.join(output_dir, "change_overlay.png")
    stats_path = os.path.join(output_dir, "change_statistics.json")
    metrics_path = os.path.join(output_dir, "inference_metrics.json")
    sih_result_path = os.path.join(output_dir, "sih_result.json")

    Image.fromarray(mask).save(mask_path)
    Image.fromarray(overlay).save(overlay_path)

    # Save outputs to root outputs/ as requested by prompt
    Image.fromarray(mask).save("outputs/change_mask.png")
    Image.fromarray(overlay).save("outputs/change_overlay.png")

    with open(stats_path, "w") as f:
        json.dump(stats, f, indent=2)
    with open("outputs/change_statistics.json", "w") as f:
        json.dump(stats, f, indent=2)

    all_metrics = {**metrics, **eval_metrics}
    with open(metrics_path, "w") as f:
        json.dump(all_metrics, f, indent=2)
    with open("outputs/inference_metrics.json", "w") as f:
        json.dump(all_metrics, f, indent=2)

    # SIH26167 Structured Output
    sih_output = {
        "task": "change_detection",
        "model": "ChangeFormerV6",
        "primary_source": "Official Author Implementation (Bandara & Patel, IGARSS 2022)",
        "dataset_baseline": "LEVIR-CD",
        "sample_pair": sample_name,
        "changed_percentage": stats.get("changed_percentage"),
        "changed_area_m2": stats.get("changed_area_m2"),
        "changed_area_hectares": stats.get("changed_area_hectares"),
        "mean_confidence": stats.get("mean_change_confidence"),
        "artifacts": {
            "mask": mask_path,
            "overlay": overlay_path,
        },
        "performance": metrics
    }
    with open(sih_result_path, "w") as f:
        json.dump(sih_output, f, indent=2)
    with open("outputs/sih_result.json", "w") as f:
        json.dump(sih_output, f, indent=2)

    print("=" * 65)
    print("DEMO TEST COMPLETED SUCCESSFULLY!")
    print("=" * 65)
    return sih_output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Official ChangeFormer LEVIR Demo")
    parser.add_argument("--sample", default="test_77_0512_0256.png", help="Sample filename")
    parser.add_argument("--checkpoint", default="changeformer/checkpoints/best_ckpt.pt", help="Path to best_ckpt.pt")
    parser.add_argument("--output_dir", default="changeformer/outputs/demo", help="Directory to save outputs")
    args = parser.parse_args()
    run_demo(sample_name=args.sample, checkpoint_path=args.checkpoint, output_dir=args.output_dir)
