# TerraMind 1.0 Tiny Standalone Package

This package contains everything you need to run the **IBM/ESA TerraMind 1.0 Tiny Any-to-Any** foundation model locally. 

## About the Model
TerraMind is a family of cross-modal earth observation foundation models developed jointly by IBM and the European Space Agency (ESA). This package leverages the `terramind_v1_tiny_generate` model.

**How it works:**
1. **Multimodal Input:** The model dynamically fuses **Sentinel-1 SAR** (Synthetic Aperture Radar) and **Sentinel-2 Multispectral** (Optical) imagery. This allows it to see through clouds using SAR while capturing rich spectral signatures using Optical data.
2. **Any-to-Any Generation:** The backbone consists of multimodal ViT (Vision Transformer) encoders and decoders. It uses joint attention to align the features from both modalities.
3. **Pretrained Downstream Output:** Instead of fine-tuning, this pipeline uses the native generative capabilities of the model to predict **LULC (Land Use / Land Cover)** segmentation directly. 

## Model Inputs & Outputs (The Basis)
* **Input A (S1GRD):** Sentinel-1 Ground Range Detected (VV and VH polarizations). Shape: `[Batch, 2, 224, 224]`.
* **Input B (S2L2A):** Sentinel-2 Level 2A (12 Multispectral bands). Shape: `[Batch, 12, 224, 224]`.
* **Output (LULC):** A 2D semantic segmentation map predicting different classes (like Water, Built-Up, Vegetation, etc.). Shape: `[Batch, Classes, 224, 224]` -> Reduced to `[224, 224]` via Argmax.

## What was done here?
To make this work seamlessly on local hardware (specifically optimized for an RTX 3050 6GB):
1. **Real Data Acquisition:** We wrote a script (`download_real_sentinel.py`) to interface with the Microsoft Planetary Computer. It fetches perfectly co-registered real S1 and S2 tiles (no simulated data!).
2. **Hardware Optimization:** The inference script (`test_terramind_generation.py`) runs the model strictly in `torch.inference_mode()`. We also disabled float16 autocast and implemented explicit `NaN` stripping (`torch.nan_to_num`) to prevent PyTorch CUDA assertions when nodata pixels are encountered from the STAC items. 
3. **Validation:** The model fits entirely within ~800MB of VRAM during the forward pass, completing inference in under 2 seconds.

Please see `userguide.md` for instructions on how to run this on your own machine.
