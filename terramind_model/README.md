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

---

## Recommended Frontend Architecture & UI Design

When integrating this multimodal model into a web application, the frontend should be purpose-built for Earth Observation (EO) data. Here is the recommended blueprint:

### 1. Key Design Challenges in Geospatial Web UIs
* **Raw GeoTIFF Handling:** Browsers cannot natively render 12-band optical or floating-point radar `.tif` files. The frontend must support **staged file handling** (showing metadata cards with file name, size, and format badge) rather than expecting an immediate client-side image preview.
* **Dual-Modality Alignment:** The UI must clearly convey that two distinct sensor types (Optical + Radar) are being fused.

### 2. Recommended Tech Stack
* **Framework:** Next.js (App Router) or React + Vite
* **Styling:** TailwindCSS with a sleek dark-mode palette (e.g., slate/zinc backgrounds with cyan and amber accents)
* **Icons:** `lucide-react` (UploadCloud, Eye, Layers, Activity, Download, RefreshCw)
* **Visualizer / Map (Optional):** Leaflet / MapLibre GL if geo-referenced map overlays are needed.

### 3. Core UI Components

#### A. Dual-Zone Modality Dropzone
* **Zone 1: Sentinel-2 Multispectral Optical**
  * Accent: Cyan / Blue (`#06b6d4`)
  * Accepts: `.tif`, `.jp2`, `.png`, `.jpg`
  * Displays: Band count tag (12 bands), spatial resolution tag (10m).
* **Zone 2: Sentinel-1 SAR Radar**
  * Accent: Amber / Gold (`#f59e0b`)
  * Accepts: `.tif`, `.png`, `.jpg`
  * Displays: Polarizations tag (VV + VH), all-weather penetration tag.
* **Staged State Feedback:** If a `.tif` file is selected, show a clear card:
  `[GeoTIFF Icon] real_s2_tile.tif (3.4 MB) • Staged for Fusion Processing`

#### B. 3-Column Comparative Visualizer
Once processing completes, show the inputs side-by-side with the generated output:
1. **Sentinel-2 Optical Preview:** Server extracts and normalizes bands 4, 3, 2 (RGB) into an RGB PNG preview.
2. **Sentinel-1 SAR Preview:** Server normalizes VV/VH radar backscatter into an amplified false-color preview.
3. **TerraMind LULC Prediction:** Color-mapped semantic segmentation output rendered in high contrast.

#### C. Interactive LULC Class Legend
Below the prediction visualizer, provide an interactive color legend explaining the class index mapping:
| Color | Class | Description |
| :--- | :--- | :--- |
| 🔵 `#1e40af` (Deep Blue) | **Water Bodies** | Oceans, lakes, rivers, reservoirs |
| 🟢 `#16a34a` (Emerald) | **Dense Vegetation** | Forests, dense tree cover |
| 🟡 `#ca8a04` (Olive / Amber) | **Crops / Grassland** | Agricultural fields, meadows, shrubs |
| 🔴 `#e11d48` (Rose / Red) | **Built-Up / Urban** | Buildings, roads, infrastructure |
| 🟤 `#78716c` (Stone / Tan) | **Bare Soil / Sand** | Fallow land, exposed rock, beaches |

#### D. Telemetry & Hardware Badges
Display operational metadata cards to give the user real-time confidence:
* **Latency:** `850ms` (Inference Forward Pass)
* **GPU Memory:** `~806 MB VRAM` (RTX 3050 friendly)
* **Model Backbone:** `IBM/ESA TerraMind 1.0 Tiny (Any-to-Any ViT)`
* **Alignment Status:** `Co-registered (224x224)`

#### E. Action Controls
* **Primary Action:** `[Run Multimodal Fusion]` button (disabled until both S1 and S2 files are selected).
* **Export Action:** `[Download LULC Result]` button to export the classified segmentation map as PNG or GeoTIFF.
* **Clear / Reset:** One-click clear to test new imagery.

### 4. API Contract / Data Flow
The frontend should communicate with the backend via `multipart/form-data`:

```typescript
// Example Request
const formData = new FormData();
formData.append("s1_file", s1File); // Sentinel-1 SAR (.tif or .png)
formData.append("s2_file", s2File); // Sentinel-2 Optical (.tif or .png)

const response = await fetch("/api/terramind/analyze", {
  method: "POST",
  body: formData,
});

const data = await response.json();
// Expected Response:
// {
//   "status": "success",
//   "s1_preview_url": "data:image/png;base64,...",
//   "s2_preview_url": "data:image/png;base64,...",
//   "lulc_output_url": "data:image/png;base64,...",
//   "telemetry": {
//     "latency_ms": 940,
//     "vram_mb": 806
//   }
// }
```

