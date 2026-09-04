# TerraMind Standalone User Guide

Follow these steps to run the TerraMind 1.0 Tiny Generation test on your own machine.

## 1. Environment Setup

It is highly recommended to use a virtual environment. You will need Python 3.10+ and a CUDA-capable GPU.

1. Open your terminal in the `terramind_model` directory.
2. Create and activate a virtual environment:
   ```bash
   python -m venv .venv
   
   # Windows
   .\.venv\Scripts\activate
   
   # Linux/Mac
   source .venv/bin/activate
   ```
3. Install the required dependencies:
   ```bash
   pip install -r requirements.txt
   ```

*(Note: Depending on your CUDA version, you may need to install PyTorch manually first by visiting the [PyTorch Get Started](https://pytorch.org/get-started/locally/) page before running the requirements install).*

## 2. HuggingFace Authentication (Optional but Recommended)

The TerraTorch library will automatically download the TerraMind model weights (~1-2GB) from HuggingFace on your first run. To avoid rate limits, it's recommended to log in:

1. Create a [HuggingFace](https://huggingface.co/) account and get an Access Token.
2. Run the login command in your terminal:
   ```bash
   huggingface-cli login
   ```

## 3. Run the Data Downloader

Before generating the map, you need real Sentinel data. 

Run the data acquisition script to fetch co-registered Sentinel-1 and Sentinel-2 tiles from the Microsoft Planetary Computer:
```bash
python download_real_sentinel.py
```

This will download `real_s2l2a.tif` and `real_s1grd.tif` and place them in the `sample_data/` folder.

## 4. Run the Inference Script

Finally, run the generation script to load the model and process the images:
```bash
python test_terramind_generation.py
```

**What happens when you run this:**
- The script loads the Sentinel-1 and Sentinel-2 GeoTIFFs.
- It instantiates the `terramind_v1_tiny_generate` model.
- It runs a forward pass utilizing Both Modalities -> LULC (Land Use / Land Cover).
- It will print hardware telemetry (Inference time, Peak VRAM).
- It generates the output image.

## 5. View the Output
The final predicted segmentation map will be saved in the `outputs/` folder as `terramind_lulc.png`. You can open this image in any standard image viewer.
