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
  InputMode,
  TaskType,
  ModelId,
} from "./types";

import { getItemIDB } from "./idb";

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
  // Always check sessionStorage first for the live Gemini/Groq result
  if (typeof window !== "undefined") {
    const stored = sessionStorage.getItem("satquery_last_result");
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as AnalysisResult;
        if (!id || id === "last" || parsed.id === id) {
          // Re-attach image data URLs from IndexedDB (or fallback to sessionStorage)
          const primaryDataUrl =
            (await getItemIDB("satquery_primary_dataurl")) ||
            sessionStorage.getItem("satquery_primary_dataurl") ||
            undefined;
          const secondaryDataUrl =
            (await getItemIDB("satquery_secondary_dataurl")) ||
            sessionStorage.getItem("satquery_secondary_dataurl") ||
            undefined;

          if (parsed.evidence?.opticalPreviewUrl) {
            parsed.imagePrimary = parsed.evidence.opticalPreviewUrl;
          } else {
            parsed.imagePrimary = primaryDataUrl;
          }

          if (parsed.inputMode === "bitemporal") {
            parsed.imageBefore = primaryDataUrl;
            parsed.imageAfter = secondaryDataUrl;
          } else if (parsed.inputMode === "optical-sar") {
            parsed.imageOptical = parsed.evidence?.opticalPreviewUrl || primaryDataUrl;
            parsed.imageSAR = parsed.evidence?.sarPreviewUrl || secondaryDataUrl;
          }
          return parsed;
        }
      } catch {
        // ignore parse errors
      }
    }

    // If id looks like a UUID, fetch from backend history
    if (id && id.length > 20) {
      try {
        const hist = await fetchSingleHistory(id);
        if (hist) {
          const rawConf = hist.confidence ?? 0.95;
          const confPercent = rawConf > 1 ? Math.round(rawConf) : Math.round(rawConf * 100);
          const visualEv = hist.visual_evidence || {};
          const metricsObj = (hist.metrics as Record<string, unknown>) || {};
          const changeKm2 = visualEv.change_area_km2 ?? (metricsObj.change_area_km2 as number | undefined);
          const changePct = visualEv.total_change_pct ?? (metricsObj.total_change_pct as number | undefined);

          return {
            id: hist.id,
            query: hist.query,
            inputMode: (hist.input_mode || "single") as InputMode,
            taskType: (hist.task || "vqa") as TaskType,
            answer: hist.summary || (hist.findings && hist.findings.length > 0 ? hist.findings.join(" ") : "Analysis completed."),
            confidence: confPercent,
            modelsUsed: (hist.models_used && hist.models_used.length > 0 ? hist.models_used : [hist.task || "vqa"]) as ModelId[],
            processingDurationMs: 1200,
            createdAt: hist.created_at,
            status: "complete" as const,
            imagePrimary: hist.primary_image_thumb || undefined,
            imageBefore: hist.input_mode === "bitemporal" ? hist.primary_image_thumb || undefined : undefined,
            imageAfter: hist.input_mode === "bitemporal" ? hist.secondary_image_thumb || undefined : undefined,
            imageOptical: hist.input_mode === "optical-sar" ? hist.primary_image_thumb || undefined : undefined,
            imageSAR: hist.input_mode === "optical-sar" ? hist.secondary_image_thumb || undefined : undefined,
            evidence: {
              changeAreaKm2: changeKm2,
              totalChangePercentage: changePct,
              layers: [
                { id: "original", label: "Optical Base", available: true, defaultVisible: true, description: "Base raster" },
                { id: "bounding-boxes", label: "Localisation", available: (visualEv.bounding_boxes?.length ?? 0) > 0, defaultVisible: true, description: "Bounding boxes" },
                { id: "change-map", label: "Change Map", available: !!visualEv.change_map || hist.task === "change-detection", defaultVisible: true, description: "Change heatmap" },
              ],
              boundingBoxes: (visualEv.bounding_boxes || []).map((bb) => ({
                id: bb.id,
                label: bb.label,
                confidence: bb.confidence,
                x: bb.x,
                y: bb.y,
                width: bb.width,
                height: bb.height,
              })),
            },
            executionTrace: (hist.execution_summary && hist.execution_summary.length > 0
              ? hist.execution_summary
              : ["ResNet-18 Validator completed", "Query processed", "Analysis complete"]
            ).map((step, i) => ({
              id: `step-${i}`,
              label: step,
              durationMs: 400 + i * 200,
              status: "done" as const,
            })),
            executionNodes: (hist.models_used && hist.models_used.length > 0
              ? hist.models_used
              : [hist.task || "vqa"]
            ).map((m) => ({
              model: m as ModelId,
              status: "completed" as const,
            })),
          };
        }
      } catch (e) {
        console.error("Failed to load historical analysis result:", e);
      }
    }
  }


  // Fallback to mock data only if nothing in session or backend
  await new Promise((r) => setTimeout(r, 80));
  const found = MOCK_RESULTS.find((r) => r.id === id);
  return found ?? MOCK_RESULTS[0];
}


// ─────────────────────────────────────────────────────────────
// analyzeImage — real API call to FastAPI /api/analyze
// ─────────────────────────────────────────────────────────────

export interface AnalyzeRequest {
  query: string;
  inputMode: "single" | "bitemporal" | "optical-sar";
  imagePrimary: File | Blob;
  imageSecondary?: File | Blob;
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
    change_mask_url?: string | null;
    optical_preview_url?: string | null;
    sar_preview_url?: string | null;
    lulc_mask_url?: string | null;
    predicted_mask?: number[][] | null;
    lulc_classes?: Array<{
      class: string;
      color: string;
      percentage: number;
      code?: number;
    }>;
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
  const taskType = (raw.task || "vqa") as AnalysisResult["taskType"];
  const inputMode = (raw.input_mode || "single") as AnalysisResult["inputMode"];

  const opticalPreview = raw.visual_evidence.optical_preview_url || undefined;
  const sarPreview = raw.visual_evidence.sar_preview_url || undefined;
  const lulcMask = raw.visual_evidence.lulc_mask_url || raw.visual_evidence.change_mask_url || undefined;

  return {
    id: raw.id,
    query: raw.query,
    inputMode,
    taskType,
    answer: raw.answer,
    confidence: raw.confidence ?? 95,
    modelsUsed: raw.models_used as AnalysisResult["modelsUsed"],
    processingDurationMs: 3200,
    createdAt: raw.created_at,
    status: "complete",
    imagePrimary: opticalPreview || primaryPreviewUrl,
    imageBefore: inputMode === "bitemporal" ? primaryPreviewUrl : undefined,
    imageAfter: inputMode === "bitemporal" ? secondaryPreviewUrl : undefined,
    imageOptical: inputMode === "optical-sar" ? (opticalPreview || primaryPreviewUrl) : undefined,
    imageSAR: inputMode === "optical-sar" ? (sarPreview || secondaryPreviewUrl) : undefined,
    evidence: {
      layers: [
        {
          id: "original",
          label: "Base Satellite Imagery",
          available: true,
          defaultVisible: true,
          description: "Satellite raster layer",
        },
        {
          id: "bounding-boxes",
          label: "Feature Localisation",
          available: raw.visual_evidence.bounding_boxes.length > 0,
          defaultVisible: true,
          description: "Localized spatial feature sectors",
        },
        {
          id: "change-map",
          label: "Temporal Difference Map",
          available: !!raw.visual_evidence.change_map,
          defaultVisible: true,
          description: "Change detection heatmap",
        },
        {
          id: "mask",
          label: "Segmentation Overlay",
          available: (raw.visual_evidence.masks.length > 0) || !!lulcMask,
          defaultVisible: !!lulcMask,
          description: "Pixel-level segmentation mask",
        },
        {
          id: "labels",
          label: "Feature Tags",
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
      lulcClasses: raw.visual_evidence.lulc_classes ?? undefined,
      lulcMaskUrl: lulcMask,
      opticalPreviewUrl: opticalPreview,
      sarPreviewUrl: sarPreview,
      predictedMask: raw.visual_evidence.predicted_mask ?? undefined,
    },

    executionTrace: (raw.execution_summary || []).map((step, i) => ({
      id: `step-${i}`,
      label: step,
      durationMs: 400 + i * 200,
      status: "done",
    })),
    executionNodes: (raw.models_used || []).map((m) => ({
      model: m as AnalysisResult["modelsUsed"][number],
      status: "completed",
    })),
  };
}

// ─────────────────────────────────────────────────────────────
// Authentication API Client & Token Management
// ─────────────────────────────────────────────────────────────

import type { User, AuthResponse } from "./types";

const TOKEN_KEY = "satquery_jwt_access_token";
const USER_KEY = "satquery_user_profile";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string, persist: boolean = true): void {
  if (typeof window === "undefined") return;
  try {
    if (persist) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
    }
  } catch {
    // ignore
  }
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: User | null, persist: boolean = true): void {
  if (typeof window === "undefined") return;
  try {
    if (!user) {
      localStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(USER_KEY);
      return;
    }
    const val = JSON.stringify(user);
    if (persist) {
      localStorage.setItem(USER_KEY, val);
    } else {
      sessionStorage.setItem(USER_KEY, val);
    }
  } catch {
    // ignore
  }
}

export function removeStoredToken(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
}

export async function loginUser(
  emailOrUsername: string,
  password: string
): Promise<AuthResponse> {
  const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email_or_username: emailOrUsername, password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Invalid credentials" }));
    throw new Error(err.detail || `Login failed (${res.status})`);
  }

  const data = (await res.json()) as AuthResponse;
  setStoredToken(data.access_token);
  setStoredUser(data.user);
  return data;
}

export async function registerUser(
  email: string,
  username: string,
  password: string,
  fullName?: string,
  role: "user" | "admin" = "user"
): Promise<AuthResponse> {
  const res = await fetch(`${BACKEND_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      username,
      password,
      full_name: fullName,
      role,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Registration failed" }));
    throw new Error(err.detail || `Registration failed (${res.status})`);
  }

  const data = (await res.json()) as AuthResponse;
  setStoredToken(data.access_token);
  setStoredUser(data.user);
  return data;
}

export async function getCurrentUser(token?: string): Promise<User | null> {
  const jwt = token || getStoredToken();
  if (!jwt) return null;

  try {
    const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${jwt}` },
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        removeStoredToken();
      }
      return null;
    }

    const userProfile = (await res.json()) as User;
    setStoredUser(userProfile);
    return userProfile;
  } catch {
    // Return cached user profile on network error instead of wiping session
    return getStoredUser();
  }
}

export async function adminCheck(token?: string): Promise<{ status: string; message: string; role: string }> {
  const jwt = token || getStoredToken();
  if (!jwt) throw new Error("No authorization token provided.");

  const res = await fetch(`${BACKEND_URL}/api/auth/admin-check`, {
    headers: { Authorization: `Bearer ${jwt}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Admin authorization failed" }));
    throw new Error(err.detail || `Access forbidden (${res.status})`);
  }

  return await res.json();
}

export async function logoutUser(): Promise<void> {
  try {
    const token = getStoredToken();
    if (token) {
      await fetch(`${BACKEND_URL}/api/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  } finally {
    removeStoredToken();
  }
}

// ─────────────────────────────────────────────────────────────
// Persistent User History API
// ─────────────────────────────────────────────────────────────

import type {
  PersistentHistoryItem,
  AdminOverview,
  AdminUserItem,
  AdminUploadItem,
} from "./types";

export async function fetchUserHistory(token?: string): Promise<PersistentHistoryItem[]> {
  const jwt = token || getStoredToken();
  if (!jwt) return [];

  const res = await fetch(`${BACKEND_URL}/api/history`, {
    headers: { Authorization: `Bearer ${jwt}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch history (${res.status})`);
  }

  return await res.json();
}

export async function fetchSingleHistory(id: string, token?: string): Promise<PersistentHistoryItem> {
  const jwt = token || getStoredToken();
  if (!jwt) throw new Error("Authentication required.");

  const res = await fetch(`${BACKEND_URL}/api/history/${id}`, {
    headers: { Authorization: `Bearer ${jwt}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch analysis record (${res.status})`);
  }

  return await res.json();
}

export async function deleteHistoryItem(id: string, token?: string): Promise<void> {
  const jwt = token || getStoredToken();
  if (!jwt) throw new Error("Authentication required.");

  const res = await fetch(`${BACKEND_URL}/api/history/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${jwt}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to delete record (${res.status})`);
  }
}

// ─────────────────────────────────────────────────────────────
// Admin Dashboard API
// ─────────────────────────────────────────────────────────────

export async function fetchAdminOverview(token?: string): Promise<AdminOverview> {
  const jwt = token || getStoredToken();
  if (!jwt) throw new Error("Administrator token required.");

  const res = await fetch(`${BACKEND_URL}/api/admin/overview`, {
    headers: { Authorization: `Bearer ${jwt}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Unauthorized" }));
    throw new Error(err.detail || `Admin access forbidden (${res.status})`);
  }

  return await res.json();
}

export async function fetchAdminUsers(token?: string): Promise<AdminUserItem[]> {
  const jwt = token || getStoredToken();
  if (!jwt) throw new Error("Administrator token required.");

  const res = await fetch(`${BACKEND_URL}/api/admin/users`, {
    headers: { Authorization: `Bearer ${jwt}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Unauthorized" }));
    throw new Error(err.detail || `Admin access forbidden (${res.status})`);
  }

  return await res.json();
}

export async function toggleAdminUserStatus(
  userId: string,
  token?: string
): Promise<{ id: string; is_active: boolean }> {
  const jwt = token || getStoredToken();
  if (!jwt) throw new Error("Administrator token required.");

  const res = await fetch(`${BACKEND_URL}/api/admin/users/${userId}/toggle-status`, {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}` },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to toggle user status" }));
    throw new Error(err.detail || `Failed (${res.status})`);
  }

  return await res.json();
}

export interface AdminCreateUserPayload {
  email: string;
  username: string;
  password: string;
  full_name?: string;
  role?: "user" | "admin";
}

export async function adminRegisterUser(
  payload: AdminCreateUserPayload,
  token?: string
): Promise<User> {
  const jwt = token || getStoredToken();
  if (!jwt) throw new Error("Administrator token required.");

  const res = await fetch(`${BACKEND_URL}/api/admin/users/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to create user account" }));
    throw new Error(err.detail || `Failed (${res.status})`);
  }

  return await res.json();
}

export async function fetchAdminRecentUploads(token?: string): Promise<AdminUploadItem[]> {
  const jwt = token || getStoredToken();
  if (!jwt) throw new Error("Administrator token required.");

  const res = await fetch(`${BACKEND_URL}/api/admin/recent-uploads`, {
    headers: { Authorization: `Bearer ${jwt}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch uploads (${res.status})`);
  }

  return await res.json();
}

// ─────────────────────────────────────────────────────────────
// Bhuvan / NRSC Historical Earth Observation API Client
// ─────────────────────────────────────────────────────────────
export interface BhuvanEpoch {
  year: number;
  date: string;
  imageSrc: string;
  sensor: string;
  gsd: string;
  cloudCover: string;
  builtUpPct: number;
  vegetationPct: number;
  waterPct: number;
  bareSoilPct: number;
  summary: string;
  milestone: string;
}

export interface BhuvanHistoricalResponse {
  status: string;
  query: string;
  region_name: string;
  location: string;
  coordinates: { lat: number; lng: number; utm: string };
  bbox: [number, number, number, number];
  provider: string;
  epochs: BhuvanEpoch[];
}

export async function fetchBhuvanHistoricalImagery(
  query: string
): Promise<BhuvanHistoricalResponse> {
  const res = await fetch(
    `${BACKEND_URL}/api/bhuvan/historical-imagery?query=${encodeURIComponent(query)}`
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Bhuvan service error" }));
    throw new Error(err.detail || `Bhuvan query failed (${res.status})`);
  }

  return await res.json();
}



