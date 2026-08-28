"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Play,
  MapPin,
  CheckCircle2,
} from "lucide-react";
import { InputModeSelector } from "@/components/upload/InputModeSelector";
import { ImageUploader } from "@/components/upload/ImageUploader";
import { BiTemporalUploader } from "@/components/upload/BiTemporalUploader";
import { OpticalSARUploader } from "@/components/upload/OpticalSARUploader";
import { QueryInput } from "@/components/query/QueryInput";
import { PRESET_SCENES } from "@/lib/mock-data";
import type { InputMode, PresetScene, UploadedImage } from "@/lib/types";

export default function AnalysisPage() {
  const router = useRouter();
  const [inputMode, setInputMode] = useState<InputMode>("bitemporal");
  const [singleImage, setSingleImage] = useState<UploadedImage | null>(null);
  const [beforeImage, setBeforeImage] = useState<UploadedImage | null>(null);
  const [afterImage, setAfterImage] = useState<UploadedImage | null>(null);
  const [opticalImage, setOpticalImage] = useState<UploadedImage | null>(null);
  const [sarImage, setSarImage] = useState<UploadedImage | null>(null);
  const [query, setQuery] = useState(
    "Quantify new infrastructure development and built-up land conversion between the two dates."
  );
  const [activePreset, setActivePreset] = useState<PresetScene | null>(PRESET_SCENES[0]);

  useMemo(() => {
    if (activePreset && !beforeImage && !singleImage) {
      if (activePreset.inputMode === "bitemporal") {
        setBeforeImage({
          id: "img-t1",
          name: activePreset.imageA.name,
          sizeBytes: 24500000,
          previewUrl: "",
          modality: activePreset.imageA.modality,
          acquisitionDate: activePreset.imageA.date,
          telemetry: activePreset.telemetry,
        });
        setAfterImage({
          id: "img-t2",
          name: activePreset.imageB?.name ?? "Target_T2.tif",
          sizeBytes: 26100000,
          previewUrl: "",
          modality: activePreset.imageB?.modality ?? "optical",
          acquisitionDate: activePreset.imageB?.date,
          telemetry: activePreset.telemetry,
        });
      }
    }
  }, [activePreset, beforeImage, singleImage]);

  const loadPreset = (preset: PresetScene) => {
    setActivePreset(preset);
    setInputMode(preset.inputMode);
    setQuery(preset.suggestedQuery);

    if (preset.inputMode === "single") {
      setSingleImage({
        id: `img-${preset.id}`,
        name: preset.imageA.name,
        sizeBytes: 18400000,
        previewUrl: "",
        modality: preset.imageA.modality,
        acquisitionDate: preset.imageA.date,
        telemetry: preset.telemetry,
      });
      setBeforeImage(null);
      setAfterImage(null);
      setOpticalImage(null);
      setSarImage(null);
    } else if (preset.inputMode === "bitemporal") {
      setBeforeImage({
        id: `img-a-${preset.id}`,
        name: preset.imageA.name,
        sizeBytes: 24500000,
        previewUrl: "",
        modality: preset.imageA.modality,
        acquisitionDate: preset.imageA.date,
        telemetry: preset.telemetry,
      });
      setAfterImage({
        id: `img-b-${preset.id}`,
        name: preset.imageB?.name ?? "T2_Scene.tif",
        sizeBytes: 26100000,
        previewUrl: "",
        modality: preset.imageB?.modality ?? "optical",
        acquisitionDate: preset.imageB?.date,
        telemetry: preset.telemetry,
      });
      setSingleImage(null);
      setOpticalImage(null);
      setSarImage(null);
    } else {
      setOpticalImage({
        id: `img-opt-${preset.id}`,
        name: preset.imageA.name,
        sizeBytes: 21000000,
        previewUrl: "",
        modality: "optical",
        acquisitionDate: preset.imageA.date,
        telemetry: preset.telemetry,
      });
      setSarImage({
        id: `img-sar-${preset.id}`,
        name: preset.imageB?.name ?? "SAR_C_Band.tif",
        sizeBytes: 19800000,
        previewUrl: "",
        modality: "sar",
        acquisitionDate: preset.imageB?.date,
        telemetry: preset.telemetry,
      });
      setSingleImage(null);
      setBeforeImage(null);
      setAfterImage(null);
    }
  };

  const hasImages = useMemo(() => {
    if (inputMode === "single") return !!singleImage;
    if (inputMode === "bitemporal") return !!beforeImage && !!afterImage;
    return !!opticalImage && !!sarImage;
  }, [inputMode, singleImage, beforeImage, afterImage, opticalImage, sarImage]);

  const canAnalyze = hasImages && query.trim().length > 3;

  const handleAnalyze = () => {
    if (!canAnalyze) return;
    router.push(`/processing?mode=${inputMode}`);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#101214]">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 h-11 border-b border-[#303438] bg-[#17191C] flex-shrink-0 text-xs">
        <span className="font-semibold uppercase tracking-wider text-[#D7D9D9]">
          New Analysis
        </span>
        <span className="text-[11px] text-[#696E71]">
          {inputMode === "bitemporal" ? "Bi-temporal Multi-Pass" : inputMode === "single" ? "Single Image Pass" : "Optical + SAR Fusion"}
        </span>
      </div>

      {/* Main Workspace Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="max-w-4xl mx-auto space-y-4">

          {/* Sample Scenes Selector */}
          <section className="space-y-1.5">
            <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block">
              Sample Satellite Scenes
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {PRESET_SCENES.map((preset) => {
                const isSelected = activePreset?.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() => loadPreset(preset)}
                    className={`p-2.5 rounded-[2px] border text-left transition-colors flex flex-col justify-between ${
                      isSelected
                        ? "bg-[#1D2023] border-[#A8B8A5] text-[#D7D9D9]"
                        : "bg-[#17191C] border-[#303438] text-[#92979A] hover:border-[#454B50] hover:text-[#D7D9D9]"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-[#A8B8A5] uppercase font-medium">
                          {preset.inputMode}
                        </span>
                        {isSelected && <CheckCircle2 size={11} className="text-[#A8B8A5]" />}
                      </div>
                      <p className="text-xs font-medium text-[#D7D9D9] truncate">
                        {preset.title.split("(")[0]}
                      </p>
                      <p className="text-[11px] text-[#696E71] truncate">
                        {preset.location}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section: Mode Selector */}
          <section className="space-y-1.5">
            <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block">
              Input Configuration
            </span>
            <InputModeSelector
              value={inputMode}
              onChange={(mode) => {
                setInputMode(mode);
                setActivePreset(null);
              }}
            />
          </section>

          {/* Section: Satellite Imagery Dropzones */}
          <section className="space-y-1.5">
            <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block">
              Satellite Imagery
            </span>

            <div className="p-3 rounded-[2px] border border-[#303438] bg-[#17191C]">
              {inputMode === "single" && (
                <ImageUploader
                  label="Satellite Image"
                  sublabel="Optical, SAR, or multispectral"
                  value={singleImage}
                  onChange={setSingleImage}
                  defaultModality="optical"
                />
              )}
              {inputMode === "bitemporal" && (
                <BiTemporalUploader
                  before={beforeImage}
                  after={afterImage}
                  onBeforeChange={setBeforeImage}
                  onAfterChange={setAfterImage}
                />
              )}
              {inputMode === "optical-sar" && (
                <OpticalSARUploader
                  optical={opticalImage}
                  sar={sarImage}
                  onOpticalChange={setOpticalImage}
                  onSARChange={setSarImage}
                />
              )}
            </div>
          </section>

          {/* Section: Natural Language Query */}
          <section className="space-y-1.5">
            <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block">
              Query
            </span>
            <QueryInput
              value={query}
              onChange={setQuery}
              inputMode={inputMode}
              disabled={!hasImages}
            />
          </section>

          {/* Dispatch Action */}
          <div className="flex items-center justify-between pt-2 pb-6 border-t border-[#303438]">
            <div className="text-xs text-[#696E71]">
              {!hasImages && "Upload imagery to enable analysis."}
              {hasImages && !query.trim() && "Enter a query to continue."}
            </div>

            <button
              id="analyze-button"
              onClick={handleAnalyze}
              disabled={!canAnalyze}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-[2px] text-xs font-medium transition-colors ${
                canAnalyze
                  ? "bg-[#A8B8A5] text-[#101214] hover:bg-[#7F927C] cursor-pointer"
                  : "bg-[#1D2023] text-[#696E71] border border-[#303438] cursor-not-allowed"
              }`}
            >
              <Play size={12} fill={canAnalyze ? "#101214" : "none"} />
              <span>Analyze</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
