# User Guide: ChangeFormer Bi-Temporal Change Detection Pipeline

This step-by-step tutorial guides you through setting up the environment, running the official LEVIR-CD benchmark demo, and analyzing real Sentinel-2 satellite pairs on your RTX 3050.

---

## 1. Environment Setup

### Prerequisites
- Windows 10/11 with NVIDIA GPU (e.g. GeForce RTX 3050 Laptop GPU, Driver $\ge 530$)
- Python 3.10+ with CUDA-enabled PyTorch ($2.0+$)

### Virtual Environment
You can use the existing virtual environment or create a fresh one:
```bash
python -m venv .venv
.\.venv\Scripts\activate
pip install -r changeformer/requirements.txt
```

Verify that PyTorch recognizes your GPU:
```bash
python -c "import torch; print('CUDA Available:', torch.cuda.is_available(), 'Device:', torch.cuda.get_device_name(0))"
```

---

## 2. Running the Official LEVIR-CD Demo

To validate that the official pretrained model weights load and execute correctly on the authors' benchmark dataset:

```bash
python changeformer/scripts/run_official_demo.py --sample test_77_0512_0256.png
```

### What happens:
1. Loads `changeformer/checkpoints/best_ckpt.pt` (492.7 MB).
2. Reads the official LEVIR-CD sample images:
   - `changeformer/data/sample/A/test_77_0512_0256.png` ($T_1$)
   - `changeformer/data/sample/B/test_77_0512_0256.png` ($T_2$)
3. Executes GPU inference using `torch.inference_mode()`.
4. Saves the results into `outputs/` and `changeformer/outputs/demo/`:
   - `change_mask.png` (High-contrast binary change mask)
   - `change_overlay.png` (Red highlighted changes over the $T_2$ visual)
   - `change_statistics.json` (Pixel counts and area calculation)
   - `inference_metrics.json` (Precision, recall, F1-score, latency, and VRAM)
   - `sih_result.json` (SIH query-routing payload)

---

## 3. Running Real Sentinel-2 Bi-Temporal Change Detection

We provide a dedicated script for testing real Sentinel-2 L2A satellite images:

```bash
python changeformer/scripts/test_real_sentinel.py \
  --image1 changeformer/data/real/sentinel2_time1.tif \
  --image2 changeformer/data/real/sentinel2_time2.tif \
  --threshold 0.15
```

### Script Arguments:
| Argument | Description | Default |
|---|---|---|
| `--image1` | Path to GeoTIFF or RGB image at Time $T_1$ (earlier date) | `changeformer/data/real/sentinel2_time1.tif` |
| `--image2` | Path to GeoTIFF or RGB image at Time $T_2$ (later date) | `changeformer/data/real/sentinel2_time2.tif` |
| `--date1` | Acquisition date of Image 1 (for metadata reporting) | `2024-05-28` |
| `--date2` | Acquisition date of Image 2 (for metadata reporting) | `2026-08-21` |
| `--threshold` | Decision threshold for change probability (0.0 to 1.0) | `0.15` |
| `--checkpoint` | Path to model weights | `changeformer/checkpoints/best_ckpt.pt` |
| `--output_dir` | Directory to store outputs | `changeformer/outputs/real_sentinel` |

---

## 4. Extracting Crops from a Copernicus Sentinel-2 SAFE Directory

If you have downloaded a Sentinel-2 `.SAFE` product from Copernicus Browser, you can automatically extract 10m RGB patches:

```python
from changeformer.preprocessing import Sentinel2SafeExtractor

extractor = Sentinel2SafeExtractor(r"C:\path\to\S2_PRODUCT.SAFE")
extractor.extract_rgb_crop(
    output_path="changeformer/data/real/my_crop.tif",
    crop_x=4000,
    crop_y=4000,
    crop_size=256
)
```

---

## 5. Interpreting the SIH26167 Structured Output

The pipeline automatically outputs `outputs/sih_result.json`:

```json
{
  "task": "change_detection",
  "model": "ChangeFormer",
  "checkpoint": "LEVIR-CD Pretrained ChangeFormerV6",
  "image_1_date": "2024-05-28",
  "image_2_date": "2026-08-21",
  "changed_percentage": 0.04,
  "changed_area_m2": 2300.0,
  "changed_area_hectares": 0.23,
  "change_mask": "changeformer/outputs/real_sentinel/change_mask.png",
  "overlay": "changeformer/outputs/real_sentinel/change_overlay.png",
  "confidence": 0.2013,
  "inference_time_ms": 366.22,
  "gpu_memory_mb": 461.16
}
```

This structure is directly consumable by the SatQuery AI query routing and LLM response layer.
