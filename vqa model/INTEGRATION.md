# SatQuery AI — Deep Technical VQA Integration Guide

This document provides a comprehensive, step-by-step technical blueprint for integrating the Visual Question Answering (VQA) models and scripts from `vqa model/` (`GeoChat-7B`, `Mini-InternVL2`, `imp.py`, and `test_mini_internvl2.py`) into the **FastAPI backend** (`backend/`) and **Next.js frontend** (`frontend/`).

---

## 📐 Architecture & End-to-End Sequence

```mermaid
sequenceDiagram
    autonumber
    actor User as User (Browser)
    participant FE as Next.js Frontend (app/page.tsx)
    participant BE as FastAPI Backend (app/main.py)
    participant RN as ResNet18 Validator (resnet_validator.py)
    participant VLM as VQA Model (vqa model/imp.py)
    participant Groq as Groq NLP API (groq/compound-mini)
    participant IDB as IndexedDB (lib/idb.ts)

    User->>FE: Upload Image + Enter Query ("Find submerged buildings")
    FE->>FE: Set state isProcessing = true & render <ProcessingStatusPanel />
    FE->>BE: POST /api/analyze (FormData: image_primary, query, input_mode)
    
    BE->>BE: Read & base64 encode image bytes
    BE->>RN: validate_images(image_primary_b64)
    
    alt Image is invalid / non-satellite
        RN-->>BE: is_satellite = False, rejection_reason
        BE-->>FE: HTTP 200 with valid_input = false & rejection message
        FE->>User: Display rejection alert in UI
    else Image is genuine satellite imagery
        RN-->>BE: is_satellite = True, modality = "optical" / "sar"
        
        BE->>VLM: run_vlm_inference(temp_img_path, query)
        Note over VLM: Runs Mini-InternVL2 / GeoChat-7B dynamic tiling & VQA inference
        VLM-->>BE: Raw Visual Insights & Feature Observations
        
        BE->>Groq: query_groq_api(query, vlm_insights, GROQ_API_KEY)
        Note over Groq: Classifies task (grounding/vqa), extracts bounding boxes, builds report
        Groq-->>BE: Structured JSON (answer, bounding_boxes, confidence)
        
        BE-->>FE: Return AnalysisResult JSON
        FE->>IDB: Save result to client history
        FE->>FE: Update state activeResult & set isProcessing = false
        FE->>User: Render <SatelliteViewer />, <AnswerPanel />, & <ExecutionTrace />
    end
```

---

## 1. Backend Integration (`backend/`)

### 1.1 Service Interface (`backend/agent/vqa_bridge.py`)

Create a bridge module inside `backend/agent/vqa_bridge.py` that interfaces with `vqa model/imp.py`:

```python
"""
SatQuery AI — VQA Model Bridge
Connects the backend agent orchestrator to the local VLM pipeline in `vqa model/imp.py`.
"""
import os
import base64
import tempfile
from typing import Dict, Any, Optional

from agent.resnet_validator import ResNet18Validator

# Import pipeline helpers from vqa model/imp.py
from vqa_model.imp import run_vlm_inference, query_groq_api


def process_vqa_request(
    query: str,
    image_primary_b64: str,
    input_mode: str = "single",
    image_secondary_b64: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Executes 3-stage analysis:
      Stage 1: ResNet18 Satellite Image Validation
      Stage 2: Mini-InternVL2 / GeoChat VLM Feature Extraction
      Stage 3: Groq LLM Synthesis & Bounding Box Generation
    """
    # ── Stage 1: ResNet18 Validation ─────────────────────────
    validator = ResNet18Validator.get_instance()
    vision_val = validator.validate_images(image_primary_b64, image_secondary_b64)
    
    if not vision_val.get("is_satellite", True):
        return {
            "valid_input": False,
            "answer": vision_val.get("rejection_reason", "Not satellite imagery."),
            "confidence": vision_val.get("confidence", 0.0),
            "execution_summary": ["ResNet18 Validator: Image rejected."],
        }
        
    modality = vision_val.get("modality", "optical")
    
    # ── Stage 2: Save temp image and run VLM ───────────────
    raw_bytes = base64.b64decode(image_primary_b64)
    with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
        tmp.write(raw_bytes)
        tmp_path = tmp.name

    try:
        # Extract visual observations from Mini-InternVL2
        vlm_insights = run_vlm_inference(tmp_path, query)
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
            
    # ── Stage 3: Groq LLM Synthesis ─────────────────────────
    groq_key = os.getenv("GROQ_API_KEY")
    if not groq_key:
        raise RuntimeError("GROQ_API_KEY missing in server environment.")
        
    analysis_report = query_groq_api(
        user_query=query,
        vlm_insights=vlm_insights,
        groq_api_key=groq_key,
    )
    
    return {
        "valid_input": True,
        "image_type": modality,
        "task": "vqa",
        "models_used": ["vqa", "groq/compound-mini"],
        "answer": analysis_report,
        "confidence": 94.5,
        "execution_summary": [
            "ResNet18: Satellite imagery verified",
            "VQA Model (Mini-InternVL2): Feature extraction complete",
            "Groq API: Analytical report synthesized",
        ],
    }
```

---

### 1.2 Specialist Model Registry (`backend/models/registry.py`)

Ensure `backend/models/registry.py` defines the VQA model metadata:

```python
REGISTRY["vqa"] = {
    "id": "vqa",
    "name": "RS-VQA (Mini-InternVL2 / GeoChat-7B)",
    "description": "Remote sensing visual question answering & visual grounding",
    "supported_tasks": ["vqa", "captioning", "grounding"],
    "required_inputs": ["single"],
    "architecture": "InternVL2-2B / GeoChat-7B + Groq LLaMA",
    "parameters": "2.1B / 7.0B",
    "latency_ms": 1200,
}
```

---

### 1.3 FastAPI Controller Endpoint (`backend/app/main.py`)

In `backend/app/main.py`, the `POST /api/analyze` route receives `FormData`, encodes images to Base64, and triggers orchestration:

```python
@app.post("/api/analyze")
async def analyze(
    query: str = Form(...),
    input_mode: str = Form(...),          # "single" | "bitemporal" | "optical-sar"
    image_primary: UploadFile = File(...),
    image_secondary: Optional[UploadFile] = File(None),
):
    # 1. Read & base64-encode uploaded files
    primary_bytes = await image_primary.read()
    primary_b64 = base64.b64encode(primary_bytes).decode("utf-8")
    
    secondary_b64 = None
    if image_secondary and image_secondary.filename:
        sec_bytes = await image_secondary.read()
        secondary_b64 = base64.b64encode(sec_bytes).decode("utf-8")
        
    # 2. Invoke VQA orchestration pipeline
    result = orchestrate(
        query=query,
        input_mode=input_mode,
        image_primary_b64=primary_b64,
        image_secondary_b64=secondary_b64,
    )
    
    # 3. Attach standard response IDs and metadata
    result["id"] = str(uuid.uuid4())
    result["query"] = query
    result["input_mode"] = input_mode
    result["created_at"] = datetime.now(timezone.utc).isoformat()
    
    return result
```

---

## 2. Frontend Integration (`frontend/`)

### 2.1 API Client (`frontend/lib/api.ts`)

The frontend API client sends a `multipart/form-data` POST request to the backend:

```typescript
import { AnalysisResult, InputMode } from "./types";

export async function analyzeImage(
  query: string,
  inputMode: InputMode,
  primaryFile: File,
  secondaryFile?: File
): Promise<AnalysisResult> {
  const formData = new FormData();
  formData.append("query", query);
  formData.append("input_mode", inputMode);
  formData.append("image_primary", primaryFile);
  if (secondaryFile) {
    formData.append("image_secondary", secondaryFile);
  }

  const response = await fetch("http://localhost:8000/api/analyze", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Analysis request failed.");
  }

  return await response.json();
}
```

---

### 2.2 Main UI Orchestrator (`frontend/app/page.tsx`)

`app/page.tsx` connects the user interaction to state management and visual rendering:

```tsx
"use client";

import { useState } from "react";
import { analyzeImage } from "@/lib/api";
import { saveHistoryEntry } from "@/lib/idb";
import { AnalysisResult, InputMode } from "@/lib/types";

import ImageUploader from "@/components/upload/ImageUploader";
import QueryInput from "@/components/query/QueryInput";
import SatelliteViewer from "@/components/results/SatelliteViewer";
import AnswerPanel from "@/components/results/AnswerPanel";
import ExecutionTrace from "@/components/results/ExecutionTrace";

export default function SatQueryApp() {
  const [inputMode, setInputMode] = useState<InputMode>("single");
  const [primaryFile, setPrimaryFile] = useState<File | null>(null);
  const [queryText, setQueryText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeResult, setActiveResult] = useState<AnalysisResult | null>(null);

  const handleAnalyze = async () => {
    if (!primaryFile || !queryText.trim()) return;
    setIsProcessing(true);

    try {
      const result = await analyzeImage(queryText, inputMode, primaryFile);
      setActiveResult(result);
      
      // Save entry to local IndexedDB history
      await saveHistoryEntry({
        id: result.id,
        resultId: result.id,
        query: result.query,
        inputMode: result.inputMode,
        taskType: result.taskType,
        confidence: result.confidence,
        modelsUsed: result.modelsUsed,
        createdAt: result.createdAt,
      });
    } catch (err) {
      console.error("Analysis failed:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex h-screen bg-background text-foreground">
      {/* Upload & Query Panel */}
      <div className="w-1/3 p-4 border-r flex flex-col space-y-4">
        <ImageUploader onFileSelect={setPrimaryFile} />
        <QueryInput query={queryText} onChange={setQueryText} onSubmit={handleAnalyze} loading={isProcessing} />
      </div>

      {/* Results Display Area */}
      <div className="w-2/3 p-4 flex flex-col space-y-4 overflow-y-auto">
        {activeResult && (
          <>
            <SatelliteViewer result={activeResult} />
            <AnswerPanel answer={activeResult.answer} confidence={activeResult.confidence} />
            <ExecutionTrace trace={activeResult.executionTrace} />
          </>
        )}
      </div>
    </div>
  );
}
```

---

### 2.3 Bounding Box & Layer Rendering (`frontend/components/results/SatelliteViewer.tsx`)

The `<SatelliteViewer />` renders bounding box overlays using the normalized `[0, 100]` percentage coordinates returned by the VQA grounding task:

```tsx
// Renders bounding box coordinates [x%, y%, width%, height%] on image container
{result.evidence?.boundingBoxes?.map((box) => (
  <div
    key={box.id}
    className="absolute border-2 border-emerald-500 bg-emerald-500/10 rounded pointer-events-none"
    style={{
      left: `${box.x}%`,
      top: `${box.y}%`,
      width: `${box.width}%`,
      height: `${box.height}%`,
    }}
  >
    <span className="absolute -top-6 left-0 px-2 py-0.5 text-xs font-mono bg-emerald-600 text-white rounded shadow">
      {box.label} ({Math.round(box.confidence * 100)}%)
    </span>
  </div>
))}
```

---

## 3. Data Schema Specifications

### 3.1 Request Payload (HTTP `POST /api/analyze`)

```http
POST /api/analyze HTTP/1.1
Host: localhost:8000
Content-Type: multipart/form-data; boundary=----WebKitFormBoundary

------WebKitFormBoundary
Content-Disposition: form-data; name="query"

Identify damaged structures and flood extent in this scene.
------WebKitFormBoundary
Content-Disposition: form-data; name="input_mode"

single
------WebKitFormBoundary
Content-Disposition: form-data; name="image_primary"; filename="satellite.jpg"
Content-Type: image/jpeg

<binary image bytes>
------WebKitFormBoundary--
```

### 3.2 Response Payload (`AnalysisResult`)

```json
{
  "id": "e4a78c12-39b0-4f81-81f1-289c89281a05",
  "query": "Identify damaged structures and flood extent in this scene.",
  "input_mode": "single",
  "task": "grounding",
  "models_used": ["vqa", "grounding"],
  "answer": "### 🛰️ Executive Summary\nAnalysis of the optical imagery confirms moderate flood inundation...\n\n### 🔍 Key Visual Findings\n- Submerged road segments detected near riverbank.\n- Residential structures showing structural damage.",
  "confidence": 94.8,
  "processing_duration_ms": 1420,
  "created_at": "2026-09-03T20:25:00Z",
  "visual_evidence": {
    "bounding_boxes": [
      {
        "id": "bb-1",
        "label": "Submerged Road",
        "confidence": 0.94,
        "x": 15.5,
        "y": 42.0,
        "width": 28.0,
        "height": 14.5
      },
      {
        "id": "bb-2",
        "label": "Damaged Building",
        "confidence": 0.89,
        "x": 62.0,
        "y": 18.0,
        "width": 12.0,
        "height": 10.0
      }
    ],
    "change_map": null
  },
  "execution_summary": [
    "ResNet18 Validator: Satellite imagery confirmed (98.5% confidence)",
    "VQA Model (Mini-InternVL2): Feature extraction complete",
    "Groq NLP: Task classified as grounding",
    "Analysis ready"
  ]
}
```

---

## 4. Converting Jupyter Notebooks to Production Worker Services

To convert `GeoChat_7B_Inference.ipynb` or `Mini_InternVL2_DriveLM_Colab.ipynb` into a dedicated production worker:

1. **Extract Core Model Loading & Inference:**
   Place model initialization inside a singleton class (similar to `ResNet18Validator` in `backend/agent/resnet_validator.py`).
2. **Preload Models at Lifespan Startup:**
   Load PyTorch weights inside FastAPI `lifespan` hook so models remain in VRAM for instant sub-second inference.
3. **Queue / Worker Architecture:**
   For high concurrency, host the VQA model in a Celery or Ray worker listening on a Redis task queue.
