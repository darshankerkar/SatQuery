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

export async function getPresetScenes(): Promise<PresetScene[]> {
  return PRESET_SCENES;
}

export async function getPresetSceneById(id: string): Promise<PresetScene | undefined> {
  return PRESET_SCENES.find((p) => p.id === id);
}

export async function getAnalysisResult(id: string): Promise<AnalysisResult | null> {
  // Simulate network latency
  await new Promise((r) => setTimeout(r, 120));
  const found = MOCK_RESULTS.find((r) => r.id === id);
  return found ?? MOCK_RESULTS[0];
}

export async function getHistory(): Promise<HistoryEntry[]> {
  await new Promise((r) => setTimeout(r, 80));
  return MOCK_HISTORY;
}

export async function getModels(): Promise<ModelInfo[]> {
  await new Promise((r) => setTimeout(r, 80));
  return SPECIALIST_MODELS;
}
