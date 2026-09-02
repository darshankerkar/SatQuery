# SatQuery AI — Standalone Captioning Specialist Model

This module provides a standalone, decoupled implementation of the **ViT-GPT2 Image Captioning** specialist model for **SatQuery AI (SIH26167)**.

It generates natural-language descriptive summaries of Earth Observation, aerial, and satellite imagery without depending on FastAPI or web servers.

---

## 1. Model Overview
- **Base Architecture**: Vision Transformer (ViT) Encoder + GPT-2 Decoder (`nlpconnect/vit-gpt2-image-captioning`).
- **Input**: Overhead optical, multispectral, or aerial imagery raster (`.jpg`, `.png`, `.tif`, `.webp`, `.bmp`).
- **Output**: Clean natural-language scene summary string.
- **Hardware Profile**: Optimized for low VRAM consumption (~600MB–1.2GB FP16) on NVIDIA RTX 3050 laptops, with CPU fallback.

---

## 2. Directory Structure

```
captioning model/
├── config.py          # Centralized configuration (beams, length, device, precision)
├── model.py           # Singleton model loader and memory manager
├── inference.py       # Preprocessing & generate_caption() interface
├── test.py            # Standalone verification test script
├── requirements.txt   # Lean dependency manifest
├── README.md          # Documentation & integration guidelines
└── models/            # Local model weight cache (created on first run)
```

---

## 3. Installation

From within the `captioning model/` directory (or inside your project virtual environment):

```bash
pip install -r requirements.txt
```

---

## 4. How to Run the Standalone Test

Run the test script directly from terminal or powershell:

```bash
python test.py
```

### Expected Output:
```text
=================================================================
 SatQuery AI — Standalone Captioning Model Test
=================================================================
[*] Hardware Execution Device : NVIDIA GeForce RTX 3050 Laptop GPU
[*] CUDA Acceleration Enabled : True
[*] Found existing sample image: .../sample_satellite.jpg
[*] Running model inference on: sample_satellite.jpg...

-----------------------------------------------------------------
 RESULTS
-----------------------------------------------------------------
  Generated Caption : "A satellite view of a coastline with docks and boats"
  Inference Time    : 142.30 ms (0.14s)
  Target Hardware   : CUDA (torch.float16)
  Active VRAM Usage : 780.45 MB
-----------------------------------------------------------------
Test completed successfully.
```

---

## 5. Python API (FastAPI Integration)

The backend or agent controller will later import and call this single clean function:

```python
from inference import generate_caption

# Pass an image file path or PIL.Image instance
caption = generate_caption("path/to/satellite_raster.tif")
print(caption)
```

---

## 6. VRAM & Performance Optimization for RTX 3050
1. **Precision**: Uses `torch.float16` on CUDA devices by default to halve VRAM usage.
2. **Inference Context**: Employs `torch.inference_mode()` to prevent gradient storage overhead.
3. **Singleton Pattern**: Ensures only a single instance of the model weights is loaded in memory at any given time.
4. **No API Keys**: Pure open-source transformer architecture running locally with zero external API dependencies.
