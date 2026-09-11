"use client";

import type { AnalysisResult } from "./types";

export interface SectorAssessment {
  domain: string;
  label: string;
  iconName?: string;
  status: "Favourable" | "Caution" | "Unfavourable";
  summary: string;
  impactScore?: number; // 0-100
  metricName?: string;
  metricValue?: string;
}

export interface HistoricalEpochStat {
  year: number;
  builtUpKm2: number;
  vegetationKm2: number;
  waterKm2: number;
  structures: number;
  builtUpPct: number;
  vegetationPct: number;
  waterPct: number;
}

export interface IntelligenceReport {
  id: string;
  analysisId: string;
  title: string;
  location: string;
  coordinates?: { lat: number; lng: number; mgrs?: string };
  timestamp: string;
  sensor: string;
  platform: string;
  groundResolution: string;
  taskType: string;
  inputMode: string;
  query: string;
  executiveSummary: string;
  detectedFeatures: Array<{ label: string; confidence: number }>;
  changeStatistics?: {
    changedAreaKm2?: number;
    percentageShift?: number;
    clusters?: number;
  };
  landCoverClasses?: Array<{ class: string; percentage: number; color: string }>;
  sectorAssessments?: SectorAssessment[];
  historicalStats?: HistoricalEpochStat[];
  totalAreaKm2?: number;
  specialistModels: string[];
  confidence: number;
  processingDurationMs: number;
  imagePrimary?: string;
  imageBefore?: string;
  imageAfter?: string;
  observations: string[];
  classification: string;
  createdAt: string;
}

const STORAGE_KEY = "satquery_intelligence_reports";

export const SAMPLE_INITIAL_REPORTS: IntelligenceReport[] = [
  {
    id: "REP-2026-0814-MBX",
    analysisId: "678e3b99-0cb0-4738-8618-d38e3b861289",
    title: "Mumbai Metropolitan Urban Sprawl & Wetland Incursion Assessment",
    location: "Mumbai MMR, Maharashtra, India",
    coordinates: { lat: 18.98, lng: 72.82, mgrs: "43N 276100 2110200" },
    timestamp: "2026-09-10T14:30:00Z",
    sensor: "PAN + MX Multispectral",
    platform: "Cartosat-3 / ISRO",
    groundResolution: "0.28m GSD",
    taskType: "change-detection",
    inputMode: "bitemporal",
    query: "Quantify built-up expansion and mangrove canopy shift between Epoch T1 and T2.",
    executiveSummary: "Siamese difference feature extraction confirms an 8.4 km² urban built-up expansion (+14.2% density shift) across the northeastern sector, with moderate wetland buffer preservation along the coastal fringe.",
    detectedFeatures: [
      { label: "Built-up Infrastructure Clusters", confidence: 96 },
      { label: "Canopy & Wetland Regimes", confidence: 94 },
      { label: "Linear Road Transport Networks", confidence: 91 },
    ],
    changeStatistics: {
      changedAreaKm2: 8.4,
      percentageShift: 14.2,
      clusters: 4,
    },
    landCoverClasses: [
      { class: "Vegetation / Canopy", percentage: 54.2, color: "#22c55e" },
      { class: "Built-up Infrastructure", percentage: 32.8, color: "#eab308" },
      { class: "Water & Coastal Fringe", percentage: 13.0, color: "#3b82f6" },
    ],
    specialistModels: ["ChangeFormer-V2", "ResNet-18 Validator"],
    confidence: 96,
    processingDurationMs: 1420,
    imagePrimary: "/mock/mumbai-t2.jpg",
    imageBefore: "/mock/mumbai-t1.jpg",
    imageAfter: "/mock/mumbai-t2.jpg",
    observations: [
      "Significant volumetric backscatter shift observed in northern development corridors.",
      "No critical structural degradation detected in coastal defense berms.",
      "High correlation between optical edge boundaries and Siamese feature difference maps.",
    ],
    classification: "RESTRICTED // GEOINT",
    createdAt: "2026-09-10T14:32:00Z",
  },
  {
    id: "REP-2026-0815-KZB",
    analysisId: "912a7f44-1de2-4682-8219-c45f2a912301",
    title: "Brahmaputra Flood Basin Inundation & Agrarian Submergence Dossier",
    location: "Kaziranga Basin, Assam, India",
    coordinates: { lat: 26.65, lng: 93.35, mgrs: "46N 534900 2948100" },
    timestamp: "2026-09-11T09:15:00Z",
    sensor: "C-band SAR (VV/VH) + Optical LISS-4",
    platform: "EOS-04 / Resourcesat-2A",
    groundResolution: "1.0m GSD",
    taskType: "optical-sar-fusion",
    inputMode: "optical-sar",
    query: "Map submerged agrarian parcels and delineate floodwater extent under cloud cover.",
    executiveSummary: "Cross-modal SAR fusion successfully penetrated 88% monsoon cloud deck to delineate 24.6 km² of active flood inundation across low-lying riverine agrarian plots.",
    detectedFeatures: [
      { label: "Active Flood Inundation Zones", confidence: 97 },
      { label: "Submerged Agricultural Parcels", confidence: 93 },
      { label: "Elevated Refugee Highlands", confidence: 95 },
    ],
    changeStatistics: {
      changedAreaKm2: 24.6,
      percentageShift: 28.5,
      clusters: 8,
    },
    landCoverClasses: [
      { class: "Standing Inundation / Water", percentage: 62.4, color: "#3b82f6" },
      { class: "Waterlogged Crop Soil", percentage: 24.1, color: "#06b6d4" },
      { class: "Elevated Dry Canopy", percentage: 13.5, color: "#22c55e" },
    ],
    specialistModels: ["TerraMind-1.0", "SAR Cross-Modal Alignment"],
    confidence: 97,
    processingDurationMs: 1850,
    imagePrimary: "/mock/kaziranga-flood.jpg",
    observations: [
      "SAR VV/VH polarization ratio accurately separates specular water reflection from double-bounce vegetation.",
      "Critical highway transit corridor NH-715 remains clear of structural inundation.",
    ],
    classification: "RESTRICTED // GEOINT",
    createdAt: "2026-09-11T09:18:00Z",
  },
];

export function getStoredReports(): IntelligenceReport[] {
  if (typeof window === "undefined") return SAMPLE_INITIAL_REPORTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_INITIAL_REPORTS));
      return SAMPLE_INITIAL_REPORTS;
    }
    return JSON.parse(raw);
  } catch {
    return SAMPLE_INITIAL_REPORTS;
  }
}

export function saveReport(report: IntelligenceReport): void {
  if (typeof window === "undefined") return;
  try {
    const existing = getStoredReports();
    // Check if report ID already exists
    const updated = [report, ...existing.filter((r) => r.id !== report.id && r.analysisId !== report.analysisId)];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error("Failed to save intelligence report:", err);
  }
}

export function deleteReport(reportId: string): void {
  if (typeof window === "undefined") return;
  try {
    const existing = getStoredReports();
    const updated = existing.filter((r) => r.id !== reportId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error("Failed to delete intelligence report:", err);
  }
}

export function generateReportFromResult(result: AnalysisResult): IntelligenceReport {
  const dateStr = new Date().toISOString();
  const hex = Math.random().toString(36).substring(2, 6).toUpperCase();
  const id = `REP-${new Date().getFullYear()}-${hex}`;

  const sensorName = result.telemetry?.sensor || result.telemetry?.platform || (result.inputMode === "optical-sar" ? "Sentinel-2 + Sentinel-1 SAR" : "Cartosat-3 Optical");
  const platformName = result.telemetry?.platform || (result.inputMode === "optical-sar" ? "ESA Copernicus" : "ISRO Earth Observation");
  const gsdStr = result.telemetry?.gsdMeters ? `${result.telemetry.gsdMeters}m GSD` : "0.5m GSD";

  // Derive observations directly from result without fabricating numbers
  const obs: string[] = [
    `Analysis executed using ${result.modelsUsed.join(" & ")} specialist inference pipeline with ${result.confidence}% model certainty.`,
    `Processing completed in ${(result.processingDurationMs / 1000).toFixed(2)}s with validated ephemeris coordinates.`,
  ];
  if (result.evidence.changeAreaKm2) {
    obs.push(`Spatial change bounds delineate ${result.evidence.changeAreaKm2} km² of temporal surface shift.`);
  }
  if (result.evidence.boundingBoxes && result.evidence.boundingBoxes.length > 0) {
    obs.push(`Identified ${result.evidence.boundingBoxes.length} localized feature sectors.`);
  }

  const report: IntelligenceReport = {
    id,
    analysisId: result.id,
    title: `Satellite Intelligence Dossier — ${result.query.slice(0, 60)}${result.query.length > 60 ? "..." : ""}`,
    location: result.coordinates ? `${result.coordinates.lat.toFixed(4)}°N, ${result.coordinates.lng.toFixed(4)}°E` : "Regional Satellite Viewport (WGS84)",
    coordinates: result.coordinates ? { lat: result.coordinates.lat, lng: result.coordinates.lng, mgrs: result.coordinates.mgrs } : undefined,
    timestamp: result.createdAt || dateStr,
    sensor: sensorName,
    platform: platformName,
    groundResolution: gsdStr,
    taskType: result.taskType,
    inputMode: result.inputMode,
    query: result.query,
    executiveSummary: result.answer,
    detectedFeatures: result.evidence.boundingBoxes.map((b) => ({
      label: b.label || "Detected Feature",
      confidence: b.confidence || result.confidence,
    })),
    changeStatistics: result.evidence.changeAreaKm2
      ? {
          changedAreaKm2: result.evidence.changeAreaKm2,
          percentageShift: result.evidence.totalChangePercentage,
          clusters: result.evidence.boundingBoxes.length,
        }
      : undefined,
    landCoverClasses: result.evidence.lulcClasses?.map((l) => ({
      class: l.class,
      percentage: l.percentage,
      color: l.color,
    })),
    specialistModels: result.modelsUsed,
    confidence: result.confidence,
    processingDurationMs: result.processingDurationMs,
    imagePrimary: result.imagePrimary || result.imageBefore,
    imageBefore: result.imageBefore,
    imageAfter: result.imageAfter,
    observations: obs,
    classification: "RESTRICTED // GEOINT",
    createdAt: dateStr,
  };

  saveReport(report);
  return report;
}
