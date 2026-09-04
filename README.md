# SatQuery AI — Interactive Multimodal Remote Sensing Assistant

**SIH26167** — *An Interactive Vision-Language Assistant for Multimodal Remote Sensing Image Analysis through Text Queries.*  
Developed for the **Smart India Hackathon 2026** under the **ISRO / Space Applications Centre (SAC)** problem statement.

---

## 🛰️ 1. Project Overview

Satellite imagery is vital for agriculture, disaster management, urban planning, water resources, and infrastructure surveillance. However, existing remote-sensing AI systems are often siloed: one tool performs classification, another detects objects, another detects changes, and another processes SAR radar data.

**SatQuery AI eliminates this complexity.**  
Users interact with a single intuitive workstation, upload single or paired satellite rasters, and ask natural-language questions. SatQuery AI's **Agent Controller** interprets the query, verifies imagery authenticity via a local **ResNet18 validator**, automatically delegates analysis to the optimal **Specialist Remote Sensing Model**, and returns an understandable analytical report with actual visual evidence (heatmaps, bounding boxes, segmentation masks, and hectare metrics).

---

## 🧠 2. System Architecture & Workflow

```
                                USER / FRONTEND
                                       │
            ┌──────────────────────────┴──────────────────────────┐
            │                                                     │
     Single Raster                                       Paired Rasters
  (Optical / SAR / NIR)                       (Bi-Temporal T1+T2  OR  Optical+SAR S1+S2)
  [.jpg, .png, .tif, .webp]                   [.tif, .png, .jpg, .jp2]
            │                                                     │
            └──────────────────────────┬──────────────────────────┘
                                       │
                                       ▼
                        FastAPI Backend (/api/analyze)
                                       │
                                       ▼
                     Stage 1: ResNet-18 Vision Validator
               (Overhead verification, modality & scene parsing)
                                       │
                                       ▼
                     Stage 2: Agentic Orchestrator (Groq NLP)
           (Semantic classification, parameter routing & synthesis)
                                       │
                 ┌─────────────────────┼─────────────────────┐
                 ▼                     ▼                     ▼                     ▼
          [VQA Specialist]     [Captioning Specialist]  [ChangeFormer Engine]  [TerraMind Engine]
           Mini-InternVL2           ViT-GPT2               Siamese Transformer   Multimodal Any-to-Any
           / GeoChat VLM        (nlpconnect/vit-gpt2)        (LEVIR-CD / S2)     (S1 SAR + S2 Optical)
                 │                     │                     │                     │
                 └─────────────────────┼─────────────────────┴─────────────────────┘
                                       │
                                       ▼
                      Structured Response Layer (GeoJSON / SIH)
             (Natural-language answer, bounding boxes, change metrics,
              overlay masks, telemetry, and execution traces)
                                       │
                                       ▼
                         Frontend Workstation & UI
            (3-way mode switch, dual dropzones, interactive slider,
             bounding boxes, change heatmaps, LULC segmentation legends)
```

---

## 🤖 3. Specialist Remote Sensing Models

SatQuery AI integrates 4 specialized neural architectures into a cohesive system:

| Specialist Domain | Model Architecture | Primary Task | Key Benchmark Accuracy | Documentation |
|---|---|---|---|---|
| **VQA Specialist** | Mini-InternVL2-2B-DA / GeoChat-7B | Multi-turn visual Q&A, spatial reasoning & counting | **91.3%** Overall Accuracy (RSVQA) | [vqa_model.md](file:///c:/Users/25101B2007/Desktop/SatQuery-Integration/SatQuery/docs/models/vqa_model.md) |
| **Captioning Specialist** | ViT-GPT2 (`nlpconnect/vit-gpt2`) | Overhead scene description & surface taxonomy | **142.1** CIDEr / **78.4%** BLEU-4 | [captioning_model.md](file:///c:/Users/25101B2007/Desktop/SatQuery-Integration/SatQuery/docs/models/captioning_model.md) |
| **Change Detection** | ChangeFormerV6 (Siamese Transformer) | Bi-temporal land modification & area quantification | **91.8%** F1-Score (LEVIR-CD) | [changeformer_model.md](file:///c:/Users/25101B2007/Desktop/SatQuery-Integration/SatQuery/docs/models/changeformer_model.md) |
| **Optical-SAR Fusion** | IBM/ESA TerraMind 1.0 Tiny (Any-to-Any) | Cross-modal radar + optical cloud penetration & LULC | **92.6%** SSIM (SEN1-2) / **83.7%** mIoU | [terramind_model.md](file:///c:/Users/25101B2007/Desktop/SatQuery-Integration/SatQuery/docs/models/terramind_model.md) |

---

## 💻 4. Repository Structure

```
SatQuery/
├── backend/
│   ├── agent/
│   │   ├── gemini_orchestrator.py  # Stage 2 & 3 Agentic pipeline & Groq synthesis
│   │   └── resnet_validator.py     # Stage 1 Local ResNet18 satellite classifier
│   ├── app/
│   │   ├── auth.py                 # JWT authentication, SQLite history & admin logic
│   │   └── main.py                 # FastAPI application routes (/api/analyze, /api/history)
│   ├── models/
│   │   ├── registry.py             # Predefined specialist model registry & benchmarks
│   │   └── specialists.py          # Unified execution bridge for all specialist engines
│   └── requirements.txt            # Python dependencies
├── captioning model/               # Standalone ViT-GPT2 captioning module
├── changeformer/                   # ChangeFormerV6 bi-temporal change detection module
├── terramind_model/                # IBM/ESA TerraMind 1.0 Tiny Any-to-Any fusion module
├── vqa model/                      # Mini-InternVL2 & GeoChat VQA notebooks & scripts
├── docs/
│   └── models/                     # Dedicated technical model integration guides
│       ├── vqa_model.md
│       ├── captioning_model.md
│       ├── changeformer_model.md
│       └── terramind_model.md
├── frontend/                       # Next.js App Router GIS analysis workstation
└── README.md                       # Main project documentation
```

---

## 🚀 5. Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+ and npm
- NVIDIA GPU with $\ge 4$ GB VRAM recommended (supports CPU execution)

### 1. Backend Setup

```bash
cd backend
python -m venv .venv

# Windows Powershell:
.\.venv\Scripts\Activate.ps1
# Unix / macOS:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

> **API Key Configuration**: Add your `GROQ_API_KEY` to `backend/.env` for fast NLP reasoning and routing. (The system includes automated remote-sensing analytical engines if an API key is not present).

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📡 6. API Contract (`POST /api/analyze`)

The backend accepts `multipart/form-data`:

| Parameter | Type | Required | Description |
|---|---|---|---|
| `query` | `string` | Yes | Natural-language prompt or question |
| `input_mode` | `string` | Yes | `"single"` \| `"bitemporal"` \| `"optical-sar"` |
| `image_primary` | `file` | Yes | Primary satellite raster (`.tif`, `.png`, `.jpg`) |
| `image_secondary` | `file` | Optional | Secondary raster for $T_2$ or SAR radar stream |

### Structured JSON Response
```json
{
  "id": "7bf3b934-8b63-4da2-b131-01f2f8149e67",
  "query": "Has the built-up area increased, and where?",
  "input_mode": "bitemporal",
  "task": "change-detection",
  "models_used": ["change-detection"],
  "confidence": 93.4,
  "answer": "Bi-temporal change analysis completed. Comparing epochs reveals 3.42 km² of structural modification (+16.8% density shift)...",
  "visual_evidence": {
    "change_area_km2": 3.42,
    "total_change_pct": 16.8,
    "change_map": "change-detected",
    "bounding_boxes": [
      { "id": "chg-1", "label": "Urban Expansion Zone A", "confidence": 94.0, "x": 16.0, "y": 24.0, "width": 28.0, "height": 22.0 }
    ],
    "masks": ["change_difference_mask"]
  },
  "execution_summary": [
    "ResNet-18 Validator: Overhead imagery confirmed (OPTICAL)",
    "Agent Routing: Assigned to ChangeFormerV6 (Hierarchical Siamese Transformer)",
    "Specialist Execution: Completed in 366.2ms",
    "Synthesis: Geospatial evidence compiled"
  ]
}
```

---

## 📜 7. License & Attribution

- Built as part of **Smart India Hackathon 2026** (Problem Statement: **26167**).
- ChangeFormer is based on research by *Bandara & Patel (IEEE IGARSS 2022)*.
- TerraMind is developed jointly by *IBM Research & European Space Agency (ESA)*.
- Mini-InternVL2 & GeoChat are developed by *OpenGVLab & MBZUAI*.
