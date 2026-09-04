# SatQuery AI (SIH26167) — ChangeFormer Change Analysis Specialist Module

This module implements the standalone **Bi-Temporal Multi-Image Change Analysis** capability for our Smart India Hackathon 2026 project, **SatQuery AI (SIH26167)**.

It fulfills the mandatory competition requirement:
> **"Multi-image change analysis: Change description or change-based visual question answering from a bi-temporal image pair shall be mandatory."**

---

## 1. System Architecture & Query Routing

SatQuery AI uses dedicated specialist models for each distinct remote-sensing modality. **ChangeFormer** is our specialist model for bi-temporal visual change detection, strictly separated from our **TerraMind** cross-modal (Optical + SAR) module:

```
                          USER QUERY
                              │
                              ▼
                        Query Router
               ┌──────────────┼──────────────┐
               ▼              ▼              ▼
          Single Image   Bi-temporal    Optical + SAR
             (VQA)        (T1 + T2)     Cross-Modal
               │              │              │
               ▼              ▼              ▼
             VLM /       ChangeFormer    TerraMind
          Segmenter       (SIH26167)     (1.0 Tiny)
               │              │              │
               │         Change Mask         │
               │       + Statistics          │
               └──────────────┼──────────────┘
                              ▼
                     LLM / Response Layer
                              ▼
                         Final Answer
```

### Routing Rules for ChangeFormer
- **Condition**: Two spatially corresponding images + different acquisition dates ($T_1 \neq T_2$) + query asks about change / comparison ("What changed?", "Where did changes occur?", "Has built-up area increased?", "Compare these dates").
- **Output**: Spatial change mask, change area in $\text{m}^2$ and hectares, and structured JSON for the explanation layer.

---

## 2. Core Implementation Principles

1. **Official Primary Source**: Built directly on the official implementation by Wele Gedara Chaminda Bandara and Vishal M. Patel (*A Transformer-Based Siamese Network for Change Detection*, IEEE IGARSS 2022).
2. **Pretrained Checkpoint**: Uses the official author's `best_ckpt.pt` (492.7 MB) trained on LEVIR-CD.
3. **Defensive Tensor Preprocessing**: Applies `torch.nan_to_num()` and validates shape, dtype, min, max, NaN/Inf counts prior to GPU transfer.
4. **Geospatial Integrity**: Strict CRS inspection, bounding box overlap calculation, and physical area computation directly from raster resolution.
5. **Edge Hardware Compatibility**: Validated on **NVIDIA GeForce RTX 3050 Laptop GPU (6 GB VRAM)** with `torch.inference_mode()`, running in $<400$ ms with peak VRAM $<465$ MB.

---

## 3. Directory Layout

```
changeformer/
├── checkpoints/              # Official pretrained weights (best_ckpt.pt, 492.7 MB)
├── data/
│   ├── sample/               # Official LEVIR-CD benchmark samples (T1, T2, GT labels)
│   └── real/                 # Real Sentinel-2 L2A bi-temporal GeoTIFFs (10m/pixel)
├── docs/
│   └── changeformer_model.md # Comprehensive architectural breakdown and theory
├── model/
│   ├── layers.py             # OverlapPatchEmbed, MixFFN, Attention, Difference modules
│   ├── encoder.py            # Hierarchical 4-stage Siamese Transformer Encoder
│   ├── decoder.py            # Multi-scale Difference and Progressive Fusion Decoder
│   └── changeformer_v6.py    # Main ChangeFormerV6 model class
├── preprocessing/
│   ├── transforms.py         # Defensive checks, tensor preparation, [-1, 1] normalization
│   ├── aligner.py            # CRS validation, spatial overlap, resolution alignment
│   └── sentinel_extractor.py # Automated 10m RGB extractor for Copernicus SAFE products
├── inference/
│   ├── engine.py             # GPU inference runner, memory profiler & latency tracker
│   └── statistics.py         # Pixel counting, percentage, and geospatial area (m², ha)
├── outputs/
│   ├── demo/                 # Results on official LEVIR-CD quickstart samples
│   └── real_sentinel/        # Results on real Sentinel-2 bi-temporal pair
├── scripts/
│   ├── run_official_demo.py  # Benchmark validation script on LEVIR sample
│   ├── acquire_real_sentinel_pair.py # Extracts pair from local SAFE & Planetary Computer
│   └── test_real_sentinel.py # CLI for end-to-end real satellite change detection
├── requirements.txt          # Python dependencies
├── README.md                 # Project & architecture overview
└── userguide.md              # Step-by-step user tutorial
```

---

## 4. Hardware & Performance Summary (RTX 3050 6GB)

| Metric | Official LEVIR-CD Demo | Real Sentinel-2 Pair |
|---|---|---|
| **GPU Device** | `cuda:0` (RTX 3050 6GB) | `cuda:0` (RTX 3050 6GB) |
| **Model Size** | 492.7 MB | 492.7 MB |
| **Model Load Time** | 1.55 s | 1.49 s |
| **Inference Latency** | 792.2 ms (0.79 s) | 366.2 ms (0.37 s) |
| **Allocated VRAM** | 168.6 MB | 168.1 MB |
| **Peak VRAM** | **461.2 MB** | **461.2 MB** |
| **VRAM Headroom** | **> 5,500 MB (92% free)** | **> 5,500 MB (92% free)** |

---

## 5. Important Evaluation Distinction for SIH26167

> [!WARNING]
> **LEVIR-CD Benchmark vs. Sentinel-2 / ISRO Evaluation**:
> - The official checkpoint was trained on **LEVIR-CD** (0.5m ultra-high resolution aerial RGB building construction).
> - While it runs natively on **10m Sentinel-2 imagery**, a 10m pixel represents a $100 \text{ m}^2$ area, which is an order of magnitude coarser than LEVIR-CD.
> - **ChangeFormer produces a spatial change mask, not a semantic classification.** It identifies *where* changes occurred; downstream models in the SatQuery AI pipeline classify *what* changed (e.g., vegetation, water, building, or bare ground).
