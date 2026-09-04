# ChangeFormerV6 — Bi-Temporal Remote Sensing Change Analysis Specialist

**SatQuery AI (SIH26167) Specialist Module**  
*Source Branches:* `changeformer` / `changeformer/`

---

## 1. Overview & Capability

The **ChangeFormer Specialist** implements deep-learning bi-temporal multi-image change detection, fulfilling the mandatory Smart India Hackathon 2026 requirement:
> *"Multi-image change analysis: Change description or change-based visual question answering from a bi-temporal image pair shall be mandatory."*

It identifies structural and environmental differences between two co-registered satellite passes taken at different dates ($T_1 \neq T_2$), answering questions such as:
- *"Has the built-up area increased, and where?"*
- *"Quantify new construction between 2022 and 2024."*
- *"Where did land-use conversion occur across these passes?"*

---

## 2. Architecture & Checkpoint Details

- **Model Architecture**: **ChangeFormerV6** (*A Transformer-Based Siamese Network for Change Detection*, IEEE IGARSS 2022).
- **Siamese Transformer Encoder**: Hierarchical 4-stage encoder with overlapping patch embeddings and shared weights for $T_1$ and $T_2$.
- **Difference & Fusion Decoder**: Multi-scale feature difference operator with progressive spatial upsampling.
- **Pretrained Checkpoint**: Official author's `best_ckpt.pt` (492.7 MB) trained on LEVIR-CD.
- **Hardware Profile (RTX 3050 6GB)**:
  - Inference Latency: **~366 ms**
  - Peak GPU VRAM: **461.2 MB** (>92% headroom available)

---

## 3. Input & Output Specifications

### Inputs
- **Pair Configuration**: Two spatially corresponding satellite rasters:
  - **Image 1 ($T_1$)**: Baseline capture pass (e.g. 2022 date).
  - **Image 2 ($T_2$)**: Surveillance capture pass (e.g. 2024 date).
- **Formats**: GeoTIFF (`.tif`, `.tiff`), PNG, JPEG.
- **Input Mode**: `bitemporal`.

### Outputs
- **Binary Change Mask**: $256 \times 256$ raster where pixel value $255$ indicates detected change and $0$ indicates unchanged terrain.
- **Visual Difference Overlay**: Alpha-blended composite highlighting changed pixels in vivid `#C96D5D` over the $T_2$ visual.
- **Geospatial Quantitative Statistics**:
  - `changed_pixels`: Absolute count of altered pixels.
  - `changed_percentage`: Ratio of changed area to total observation window.
  - `changed_area_m2`: Total surface area modified in square meters ($m^2$).
  - `changed_area_hectares`: Area in hectares ($ha$) computed directly from pixel GSD.
  - `mean_change_confidence`: Softmax probability across changed clusters.

---

## 4. Benchmark Accuracy & Validation Metrics

| Evaluation Benchmark | Metric | Score | Details |
|---|---|---|---|
| **LEVIR-CD** (Building Change) | F1-Score | **91.8%** | Official test set evaluation |
| **LEVIR-CD** | Precision / Recall | **92.4% / 91.2%** | Balance of true changes vs false alarms |
| **LEVIR-CD** | Overall Accuracy (OA) | **98.8%** | Pixel-level classification accuracy |
| **Sentinel-2 Real Pair** | Latency | **366.2 ms** | GPU forward pass on 10m Sentinel-2 pair |

---

## 5. End-to-End Processing Steps

1. **Step 1: CRS & Resolution Alignment (`aligner.py`)**  
   Validates spatial coordinate reference systems, resamples rasters to matching pixel dimensions, and clips bounding extents.
2. **Step 2: Defensive Normalization (`transforms.py`)**  
   Converts RGB or GeoTIFF data to tensors normalized in range $[-1, 1]$, applying `torch.nan_to_num()` to eliminate STAC nodata anomalies.
3. **Step 3: Siamese Hierarchical Forward Pass (`ChangeFormerV6`)**  
   Features from $T_1$ and $T_2$ pass through the 4-stage encoder. Multi-scale feature difference operators compute spatial divergence vectors.
4. **Step 4: Spatial Heatmap & Hectare Computation (`statistics.py`)**  
   The binary mask is generated via argmax/thresholding. Physical ground area is computed from pixel ground sample distance (GSD).
5. **Step 5: Visual Composite & Interactive UI Delivery**  
   The mask, overlay, and statistics are sent to the frontend results workstation, displaying the before/after comparison slider and area metrics.
