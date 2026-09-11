// Core domain types for SatQuery AI GEOINT Platform

export type InputMode = "single" | "bitemporal" | "optical-sar";

export type TaskType =
  | "vqa"
  | "captioning"
  | "grounding"
  | "change-detection"
  | "optical-sar-fusion";

export type ModelId =
  | "vqa"
  | "captioning"
  | "grounding"
  | "change-detection"
  | "optical-sar-fusion";

export type ImageModality = "optical" | "sar" | "multispectral" | "thermal";

export interface GeoCoordinates {
  lat: number;
  lng: number;
  utm?: string;
  mgrs?: string;
  elevationM?: number;
}

export interface TelemetryMetadata {
  sensor: string;
  platform: string;
  gsdMeters: number;
  cloudCoverPct: number;
  sunAzimuthDeg: number;
  sunElevationDeg: number;
  acquisitionDate: string;
  orbitPass: "Ascending" | "Descending";
  bboxCoordinates: [number, number, number, number]; // [minLat, minLng, maxLat, maxLng]
}

export interface UploadedImage {
  id: string;
  name: string;
  sizeBytes: number;
  previewUrl: string;
  modality: ImageModality;
  acquisitionDate?: string;
  telemetry?: TelemetryMetadata;
}

export interface PresetScene {
  id: string;
  title: string;
  location: string;
  coordinates: GeoCoordinates;
  inputMode: InputMode;
  taskType: TaskType;
  description: string;
  suggestedQuery: string;
  telemetry: TelemetryMetadata;
  imageA: {
    name: string;
    modality: ImageModality;
    date: string;
  };
  imageB?: {
    name: string;
    modality: ImageModality;
    date: string;
  };
}

export interface ProcessingStep {
  id: string;
  label: string;
  description: string;
  status: "pending" | "active" | "done" | "error";
  durationMs: number;
  telemetryLog?: string;
}

export type EvidenceLayerType =
  | "original"
  | "false-color-nir"
  | "change-map"
  | "mask"
  | "bounding-boxes"
  | "labels"
  | "grid-overlay";

export interface EvidenceLayer {
  id: EvidenceLayerType;
  label: string;
  available: boolean;
  defaultVisible: boolean;
  opacity?: number;
  description?: string;
}

export interface BoundingBox {
  id: string;
  label: string;
  confidence: number;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  width: number;
  height: number;
  geoCoords?: string;
  areaSqMeters?: number;
}

export interface AnalysisEvidence {
  layers: EvidenceLayer[];
  boundingBoxes: BoundingBox[];
  changeMapColor?: string;
  maskColor?: string;
  changeAreaKm2?: number;
  totalChangePercentage?: number;
  lulcClasses?: Array<{
    class: string;
    color: string;
    percentage: number;
    code?: number;
  }>;
  lulcMaskUrl?: string;
  opticalPreviewUrl?: string;
  sarPreviewUrl?: string;
  predictedMask?: number[][];
}


export interface ExecutionNode {
  model: ModelId;
  status: "pending" | "running" | "completed" | "error";
  durationMs?: number;
  flopssGiga?: number;
  tokensProcessed?: number;
}

export interface TraceStep {
  id: string;
  label: string;
  durationMs: number;
  status: "done" | "error";
  modelUsed?: string;
  outputSummary?: string;
}

export interface AnalysisResult {
  id: string;
  query: string;
  inputMode: InputMode;
  taskType: TaskType;
  answer: string;
  confidence: number; // 0-100
  modelsUsed: ModelId[];
  processingDurationMs: number;
  createdAt: string;
  evidence: AnalysisEvidence;
  executionTrace: TraceStep[];
  executionNodes: ExecutionNode[];
  status: "processing" | "complete" | "error";
  imagePrimary?: string;
  imageBefore?: string;
  imageAfter?: string;
  imageOptical?: string;
  imageSAR?: string;
  coordinates?: GeoCoordinates;
  telemetry?: TelemetryMetadata;
}

export interface HistoryEntry {
  id: string;
  resultId: string;
  query: string;
  inputMode: InputMode;
  taskType: TaskType;
  confidence: number;
  modelsUsed: ModelId[];
  createdAt: string;
  targetLocation?: string;
}

export interface ModelBenchmark {
  name: string;
  score: string;
  metric: string;
  description: string;
}

export interface ModelInfo {
  id: ModelId;
  name: string;
  code: string;
  purpose: string;
  status: "available" | "loading" | "unavailable";
  inputTypes: string[];
  outputTypes: string[];
  architecture: string;
  parameters: string;
  latencyMs: number;
  benchmarks: ModelBenchmark[];
}

export type UserRole = "user" | "admin";

export interface User {
  id: string;
  email: string;
  username: string;
  full_name?: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface PersistentHistoryItem {
  id: string;
  user_id: string;
  query: string;
  input_mode: string;
  task: string;
  summary?: string;
  findings: string[];
  models_used: string[];
  confidence?: number;
  execution_summary: string[];
  visual_evidence?: {
    bounding_boxes?: Array<{
      id: string;
      label: string;
      confidence: number;
      x: number;
      y: number;
      width: number;
      height: number;
    }>;
    masks?: string[];
    change_map?: string;
    change_area_km2?: number;
    total_change_pct?: number;
  };
  metrics?: Record<string, unknown>;
  primary_image_thumb?: string | null;
  secondary_image_thumb?: string | null;
  created_at: string;
}

export interface AdminOverview {
  total_users: number;
  total_analyses: number;
  active_users: number;
  task_distribution: Record<string, number>;
  recent_activity: Array<{
    id: string;
    user_id?: string;
    username: string;
    action: string;
    details: string;
    created_at: string;
  }>;
  recent_analyses: Array<{
    id: string;
    user_id: string;
    username?: string;
    query: string;
    input_mode: string;
    task: string;
    models_used: string[];
    confidence: number;
    created_at: string;
    primary_image_thumb?: string | null;
  }>;
}

export interface AdminUserItem {
  id: string;
  email: string;
  username: string;
  full_name?: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  analyses_count: number;
  last_active?: string | null;
}

export interface AdminUploadItem {
  id: string;
  user_id: string;
  username?: string;
  query: string;
  input_mode: string;
  task: string;
  primary_image_thumb?: string | null;
  secondary_image_thumb?: string | null;
  created_at: string;
}


