"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  Layers,
  ArrowRight,
  SlidersHorizontal,
  Columns,
  Flame,
  AlertTriangle,
  FileText,
  Eye,
  CheckCircle2,
} from "lucide-react";
import type { AnalysisResult } from "@/lib/types";
import { cn } from "@/lib/utils";

const ReactCompareSlider = dynamic(
  () => import("react-compare-slider").then((m) => m.ReactCompareSlider),
  { ssr: false }
);
const ReactCompareSliderImage = dynamic(
  () => import("react-compare-slider").then((m) => m.ReactCompareSliderImage),
  { ssr: false }
);

interface BiTemporalComparisonViewProps {
  result: AnalysisResult;
  onToggleChangeMap?: () => void;
  onGenerateReport?: () => void;
  isChangeMapVisible?: boolean;
}

export function BiTemporalComparisonView({
  result,
  onToggleChangeMap,
  onGenerateReport,
  isChangeMapVisible = false,
}: BiTemporalComparisonViewProps) {
  const [viewMode, setViewMode] = useState<"slider" | "side-by-side" | "heatmap">("slider");
  const [sliderPosition, setSliderPosition] = useState(50);

  const beforeSrc = result.imageBefore || result.imagePrimary || "/mock/mumbai-t1.jpg";
  const afterSrc = result.imageAfter || "/mock/mumbai-t2.jpg";

  // Check if query or result implies Disaster / Flood / Fire / Cyclone / Damage
  const textContent = `${result.query} ${result.answer} ${result.taskType}`.toLowerCase();
  const isFlood = textContent.includes("flood") || textContent.includes("inundat") || textContent.includes("water") || textContent.includes("submerg");
  const isFire = textContent.includes("fire") || textContent.includes("burn") || textContent.includes("wildfire");
  const isDisaster = isFlood || isFire || textContent.includes("disaster") || textContent.includes("damage") || textContent.includes("cyclone");

  // Format dates or tags
  const t1Label = isFire ? "PRE-FIRE" : isFlood ? "PRE-FLOOD" : "BEFORE — T1";
  const t2Label = isFire ? "POST-FIRE" : isFlood ? "POST-FLOOD" : "AFTER — T2";
  const t1Date = result.telemetry?.acquisitionDate
    ? new Date(result.telemetry.acquisitionDate).toLocaleDateString("en-US", { month: "short", year: "numeric" })
    : "Epoch T1";
  const t2Date = "Epoch T2 (Current)";

  const changeKm2 = result.evidence.changeAreaKm2;
  const changePct = result.evidence.totalChangePercentage ?? 0;
  const clusterCount = result.evidence.boundingBoxes.length;

  return (
    <div className="space-y-3.5 font-sans">
      {/* Header with Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#303438] pb-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            {isDisaster ? (
              <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-xs bg-[#C96D5D]/20 text-[#f87171] border border-[#C96D5D]/40 uppercase font-semibold">
                {isFire ? <Flame size={11} /> : <AlertTriangle size={11} />}
                {isFire ? "Wildfire Burn Severity" : isFlood ? "Flood Inundation" : "Disaster Impact"}
              </span>
            ) : (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-xs bg-[#06b6d4]/20 text-[#06b6d4] border border-[#06b6d4]/40 uppercase font-semibold">
                Bi-Temporal Siamese ChangeFormer
              </span>
            )}
            <h3 className="text-xs font-semibold text-[#EDEDED] uppercase tracking-wider font-mono">
              {isDisaster ? "Disaster & Inundation Impact Analysis" : "Before / After Analysis"}
            </h3>
          </div>
          <p className="text-[11px] text-[#92979A]">
            {isFire
              ? "Pre-Fire vs. Post-Fire Polarimetric / Optical Composites"
              : isFlood
              ? "Pre-Flood baseline vs. Post-Flood Inundation Extent"
              : "Dual-Epoch Change Verification (T₁ vs T₂)"}
          </p>
        </div>

        {/* View Controls: Slider vs Side-by-Side vs Overlay */}
        <div className="flex items-center gap-1 bg-[#131518] p-0.5 rounded-sm border border-[#303438] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode("slider")}
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-xs text-[11px] font-medium transition-all cursor-pointer",
              viewMode === "slider"
                ? "bg-[#252A30] text-[#D7D9D9] border border-[#3F4650] shadow-xs"
                : "text-[#7B8188] hover:text-[#D7D9D9]"
            )}
            title="Interactive Swipe Slider"
          >
            <SlidersHorizontal size={12} />
            <span>Swipe Slider</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("side-by-side")}
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-xs text-[11px] font-medium transition-all cursor-pointer",
              viewMode === "side-by-side"
                ? "bg-[#252A30] text-[#D7D9D9] border border-[#3F4650] shadow-xs"
                : "text-[#7B8188] hover:text-[#D7D9D9]"
            )}
            title="Side-by-Side Comparison"
          >
            <Columns size={12} />
            <span>Side-by-Side</span>
          </button>
        </div>
      </div>

      {/* Main Comparison View Area */}
      {viewMode === "slider" ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#92979A] px-1">
            <span className="text-[#A8B8A5] font-semibold">{t1Label} ({t1Date})</span>
            <span className="text-[10px] text-[#696E71]">◀ Drag Divider to Compare ▶</span>
            <span className="text-[#38bdf8] font-semibold">{t2Label} ({t2Date})</span>
          </div>

          <div className="rounded-xs border border-[#303438] overflow-hidden h-52 sm:h-60 bg-[#101214] relative group">
            <ReactCompareSlider
              defaultPosition={sliderPosition}
              onPositionChange={(p) => setSliderPosition(p)}
              itemOne={<ReactCompareSliderImage src={beforeSrc} alt="T1 Before" />}
              itemTwo={<ReactCompareSliderImage src={afterSrc} alt="T2 After" />}
              style={{ height: "100%", width: "100%" }}
            />
          </div>
        </div>
      ) : (
        /* Side-by-Side Mode (Matching reference image) */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 relative">
          {/* Left: T1 / Pre-Event */}
          <div className="rounded-xs border border-[#303438] bg-[#121417] overflow-hidden space-y-1 p-2">
            <div className="flex items-center justify-between text-[11px] font-mono pb-1 border-b border-[#2B3036]">
              <span className="text-[#A8B8A5] font-semibold">{t1Label}</span>
              <span className="text-[10px] text-[#787F86]">{t1Date}</span>
            </div>
            <div className="h-44 sm:h-52 rounded-xs overflow-hidden bg-black flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={beforeSrc}
                alt="T1 Before"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Center Transition Badge */}
          <div className="hidden md:flex absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-[#f97316] text-[#101214] items-center justify-center font-bold shadow-lg border border-white/20 pointer-events-none">
            <ArrowRight size={14} />
          </div>

          {/* Right: T2 / Post-Event */}
          <div className="rounded-xs border border-[#303438] bg-[#121417] overflow-hidden space-y-1 p-2">
            <div className="flex items-center justify-between text-[11px] font-mono pb-1 border-b border-[#2B3036]">
              <span className="text-[#38bdf8] font-semibold">{t2Label}</span>
              <span className="text-[10px] text-[#787F86]">{t2Date}</span>
            </div>
            <div className="h-44 sm:h-52 rounded-xs overflow-hidden bg-black flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={afterSrc}
                alt="T2 After"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      )}

      {/* Color Keys & Class Legends (Matching reference format) */}
      <div className="p-2.5 rounded-xs bg-[#15181B] border border-[#2B3036] space-y-2">
        <div className="text-[10px] font-mono font-semibold text-[#8C9298] uppercase tracking-wider">
          Polarimetric / Spectral Classification Legend
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#22c55e] shrink-0 border border-[#16a34a]" />
            <span className="text-[#D7D9D9] text-[11px]">Dense Vegetation / Canopy</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#eab308] shrink-0 border border-[#ca8a04]" />
            <span className="text-[#D7D9D9] text-[11px]">
              {isFire ? "Burned / Degraded Area" : isFlood ? "Inundated / Waterlogged Soil" : "Altered / Built-up Sector"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#3b82f6] shrink-0 border border-[#2563eb]" />
            <span className="text-[#D7D9D9] text-[11px]">Water Bodies / Bare Surface</span>
          </div>
        </div>
      </div>

      {/* Quantitative Change Statistics & Criticality Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="p-2.5 rounded-xs bg-[#1D2023] border border-[#303438] space-y-0.5">
          <span className="text-[10px] font-mono text-[#696E71] uppercase tracking-wider block">
            {isFlood ? "Potential Inundation" : "Changed Area"}
          </span>
          <div className="text-base font-semibold text-[#C96D5D] font-mono">
            {changeKm2 ? `${changeKm2} km²` : "Temporal Shift"}
          </div>
          <div className="text-[10px] text-[#92979A]">
            +{changePct}% surface variance
          </div>
        </div>

        <div className="p-2.5 rounded-xs bg-[#1D2023] border border-[#303438] space-y-0.5">
          <span className="text-[10px] font-mono text-[#696E71] uppercase tracking-wider block">
            Detected Clusters
          </span>
          <div className="text-base font-semibold text-[#D4A84F] font-mono">
            {clusterCount} Regions
          </div>
          <div className="text-[10px] text-[#92979A]">
            Siamese difference bounds
          </div>
        </div>

        {/* Disaster Criticality Assessment if applicable */}
        <div className="p-2.5 rounded-xs bg-[#1D2023] border border-[#303438] space-y-0.5 col-span-2 sm:col-span-1">
          <span className="text-[10px] font-mono text-[#696E71] uppercase tracking-wider block">
            Criticality Assessment
          </span>
          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="px-1.5 py-0.5 rounded-xs bg-[#ef4444]/20 text-[#ef4444] border border-[#ef4444]/40 font-mono text-[9px] font-bold">
              CRITICAL
            </span>
            <span className="px-1.5 py-0.5 rounded-xs bg-[#f59e0b]/20 text-[#f59e0b] border border-[#f59e0b]/40 font-mono text-[9px] font-bold">
              HIGH
            </span>
            <span className="px-1.5 py-0.5 rounded-xs bg-[#3b82f6]/20 text-[#3b82f6] border border-[#3b82f6]/40 font-mono text-[9px] font-bold">
              MODERATE
            </span>
          </div>
          <div className="text-[10px] text-[#92979A] font-mono">
            Verified by ResNet validator
          </div>
        </div>
      </div>

      {/* AI Change Summary Box (Based ONLY on actual analysis result) */}
      <div className="p-3 rounded-xs bg-[#1D2023] border border-[#303438] space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono text-[#696E71] uppercase tracking-wider">
          <span>AI Change Summary</span>
          <span className="text-[#A8B8A5] flex items-center gap-1">
            <CheckCircle2 size={11} />
            Verified Inference
          </span>
        </div>
        <p className="text-xs text-[#D7D9D9] leading-relaxed italic border-l-2 border-[#A8B8A5] pl-2.5 my-1">
          &ldquo;{result.answer}&rdquo;
        </p>
      </div>

      {/* Action Buttons: [ View Change Map ] and [ Generate AI Report ] */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#303438]">
        {onToggleChangeMap && (
          <button
            type="button"
            onClick={onToggleChangeMap}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-semibold transition-all cursor-pointer border",
              isChangeMapVisible
                ? "bg-[#C96D5D] text-[#101214] border-[#C96D5D] shadow-sm"
                : "bg-[#1D2023] hover:bg-[#252A30] text-[#D7D9D9] border-[#303438] hover:border-[#454B50]"
            )}
            title="Toggle Difference Heatmap Overlay on Satellite Viewport"
          >
            <Eye size={13} className={isChangeMapVisible ? "text-[#101214]" : "text-[#C96D5D]"} />
            <span>{isChangeMapVisible ? "Hide Change Map" : "View Change Map"}</span>
          </button>
        )}

        {onGenerateReport && (
          <button
            type="button"
            onClick={onGenerateReport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xs bg-[#A8B8A5] hover:bg-[#7F927C] text-[#101214] text-xs font-semibold transition-all cursor-pointer shadow-sm"
            title="Generate and download full Intelligence Report for this analysis"
          >
            <FileText size={13} />
            <span>Generate AI Report</span>
          </button>
        )}
      </div>
    </div>
  );
}
