/**
 * SatQuery AI — Frontend API Client
 * All real analysis calls go through FastAPI backend.
 * The Gemini API key is NEVER used or stored on the frontend.
 */

import {
  MOCK_HISTORY,
  MOCK_RESULTS,
  PRESET_SCENES,
  SPECIALIST_MODELS,
} from "./mock-data";
import type {
  AnalysisResult,
  HistoryEntry,
  ModelInfo,
  PresetScene,
} from "./types";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000";

// ─────────────────────────────────────────────────────────────
// Mock helpers (still used for history, models page, presets)
// ─────────────────────────────────────────────────────────────

export async function getPresetScenes(): Promise<PresetScene[]> {
  return PRESET_SCENES;
}

export async function getPresetSceneById(
  id: string
): Promise<PresetScene | undefined> {
  return PRESET_SCENES.find((p) => p.id === id);
}

export async function getHistory(): Promise<HistoryEntry[]> {
  await new Promise((r) => setTimeout(r, 80));
  return MOCK_HISTORY;
}

export async function getModels(): Promise<ModelInfo[]> {
  await new Promise((r) => setTimeout(r, 80));
  return SPECIALIST_MODELS;
}

// ─────────────────────────────────────────────────────────────
// getAnalysisResult — reads from sessionStorage if real result
// exists, otherwise falls back to mock data.
// ─────────────────────────────────────────────────────────────

export async function getAnalysisResult(
  id: string
): Promise<AnalysisResult | null> {
  // Try sessionStorage for a real result stored after /api/analyze
  if (typeof window !== "undefined") {
    const stored = sessionStorage.getItem("satquery_last_result");
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as AnalysisResult;
        // Return if the id matches or if we're looking for the last result
        if (!id || parsed.id === id || id === "last") {
          return parsed;
        }
      } catch {
        // ignore parse errors
      }
    }
  }

  // Fallback to mock data
  await new Promise((r) => setTimeout(r, 120));
  const found = MOCK_RESULTS.find((r) => r.id === id);
  return found ?? MOCK_RESULTS[0];
}

// ─────────────────────────────────────────────────────────────
// analyzeImage — real API call to FastAPI /api/analyze
// ─────────────────────────────────────────────────────────────

export interface AnalyzeRequest {
  query: string;
  inputMode: "single" | "bitemporal" | "optical-sar";
  imagePrimary: File | Blob;       // T1, single, or optical image
  imageSecondary?: File | Blob;    // T2 or SAR image (optional)
}

export interface BackendAnalysisResult {
  id: string;
  valid_input: boolean;
  image_type: string | null;
  task: string;
  models_used: string[];
  answer: string;
  confidence: number | null;
  visual_evidence: {
    bounding_boxes: Array<{
      id: string;
      label: string;
      confidence: number;
      x: number;
      y: number;
      width: number;
      height: number;
    }>;
    masks: unknown[];
    change_map: string | null;
    change_area_km2: number | null;
    total_change_pct: number | null;
  };
  execution_summary: string[];
  fallback_used: boolean;
  fallback_type: string | null;
  query: string;
  input_mode: string;
  created_at: string;
}

export async function analyzeImage(
  req: AnalyzeRequest
): Promise<BackendAnalysisResult> {
  const form = new FormData();
  form.append("query", req.query);
  form.append("input_mode", req.inputMode);
  form.append("image_primary", req.imagePrimary, "primary.jpg");
  if (req.imageSecondary) {
    form.append("image_secondary", req.imageSecondary, "secondary.jpg");
  }

  const res = await fetch(`${BACKEND_URL}/api/analyze`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Unknown error" }));
    throw new Error(
      (err as { detail?: string }).detail ?? `HTTP ${res.status}`
    );
  }

  const data = (await res.json()) as BackendAnalysisResult;
  return data;
}

// ─────────────────────────────────────────────────────────────
// mapBackendToAnalysisResult — converts backend response to the
// frontend AnalysisResult shape used in the results page.
// ─────────────────────────────────────────────────────────────

export function mapBackendToAnalysisResult(
  raw: BackendAnalysisResult,
  primaryPreviewUrl?: string,
  secondaryPreviewUrl?: string
): AnalysisResult {
  const taskType = raw.task as AnalysisResult["taskType"];
  const inputMode = raw.input_mode as AnalysisResult["inputMode"];

  return {
    id: raw.id,
    query: raw.query,
    inputMode,
    taskType,
    answer: raw.answer,
    confidence: raw.confidence ?? 0,
    modelsUsed: raw.models_used as AnalysisResult["modelsUsed"],
    processingDurationMs: 0,
    createdAt: raw.created_at,
    status: "complete",
    imagePrimary: primaryPreviewUrl,
    imageBefore: inputMode === "bitemporal" ? primaryPreviewUrl : undefined,
    imageAfter: inputMode === "bitemporal" ? secondaryPreviewUrl : undefined,
    imageOptical: inputMode === "optical-sar" ? primaryPreviewUrl : undefined,
    imageSAR: inputMode === "optical-sar" ? secondaryPreviewUrl : undefined,
    evidence: {
      layers: [
        {
          id: "original",
          label: "Original Image",
          available: true,
          defaultVisible: true,
          description: "Raw satellite imagery",
        },
        {
          id: "bounding-boxes",
          label: "Detections",
          available: raw.visual_evidence.bounding_boxes.length > 0,
          defaultVisible: true,
          description: "Object bounding boxes from grounding model",
        },
        {
          id: "change-map",
          label: "Change Map",
          available: !!raw.visual_evidence.change_map,
          defaultVisible: true,
          description: "Change detection heatmap",
        },
        {
          id: "mask",
          label: "Segmentation Mask",
          available: raw.visual_evidence.masks.length > 0,
          defaultVisible: false,
          description: "Pixel-level segmentation mask",
        },
        {
          id: "labels",
          label: "Labels",
          available: raw.visual_evidence.bounding_boxes.length > 0,
          defaultVisible: true,
          description: "Detection labels and confidence scores",
        },
      ],
      boundingBoxes: raw.visual_evidence.bounding_boxes.map((bb) => ({
        id: bb.id,
        label: bb.label,
        confidence: bb.confidence,
        x: bb.x,
        y: bb.y,
        width: bb.width,
        height: bb.height,
      })),
      changeAreaKm2: raw.visual_evidence.change_area_km2 ?? undefined,
      totalChangePercentage: raw.visual_evidence.total_change_pct ?? undefined,
    },
    executionTrace: raw.execution_summary.map((step, i) => ({
      id: `step-${i}`,
      label: step,
      durationMs: 0,
      status: "done",
    })),
    executionNodes: raw.models_used.map((m) => ({
      model: m as AnalysisResult["modelsUsed"][number],
      status: "completed",
    })),
  };
}
