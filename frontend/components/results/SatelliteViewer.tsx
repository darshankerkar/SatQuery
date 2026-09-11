"use client";

import { useState, useCallback, useRef } from "react";
import {
  Plus,
  Minus,
  RotateCcw,
  Maximize2,
  Layers,
  Columns3,
} from "lucide-react";
import type { AnalysisResult, EvidenceLayerType, BoundingBox } from "@/lib/types";

interface SatelliteViewerProps {
  result: AnalysisResult;
  activeImageSrc: string;
  visibleLayers: Set<EvidenceLayerType>;
}

type TerraMindViewMode = "tri-panel" | "optical" | "sar" | "lulc";

export function SatelliteViewer({ result, activeImageSrc, visibleLayers }: SatelliteViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [terraMindMode, setTerraMindMode] = useState<TerraMindViewMode>("tri-panel");
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const zoomIn = () => setZoom((z) => Math.min(z + 0.25, 4));
  const zoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.75));
  const resetView = () => {
    setZoom(1);
    setTranslate({ x: 0, y: 0 });
  };

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (zoom <= 1) return;
    setIsPanning(true);
    lastPos.current = { x: e.clientX, y: e.clientY };
  }, [zoom]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isPanning || !lastPos.current) return;
      const dx = e.clientX - lastPos.current.x;
      const dy = e.clientY - lastPos.current.y;
      setTranslate((t) => ({ x: t.x + dx, y: t.y + dy }));
      lastPos.current = { x: e.clientX, y: e.clientY };
    },
    [isPanning]
  );

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    lastPos.current = null;
  }, []);

  const showChangeMap = visibleLayers.has("change-map");
  const showMask = visibleLayers.has("mask");
  const showBBoxes = visibleLayers.has("bounding-boxes") && result.evidence.boundingBoxes.length > 0;
  const showLabels = visibleLayers.has("labels");
  const showOriginal = visibleLayers.has("original");

  const isTerraMind = result.taskType === "optical-sar-fusion" || result.inputMode === "optical-sar";
  const isChangeFormer = result.taskType === "change-detection" || result.inputMode === "bitemporal";

  const opticalImageSrc =
    result.imageOptical ||
    result.evidence.opticalPreviewUrl ||
    result.imagePrimary ||
    activeImageSrc;

  const sarImageSrc =
    result.imageSAR ||
    result.evidence.sarPreviewUrl ||
    "";

  const lulcMaskSrc =
    result.evidence.lulcMaskUrl ||
    "";

  const defaultImageSrc = activeImageSrc || result.imagePrimary || "/mock/mumbai-t2.jpg";

  // Selected single image for focused view
  const focusedImageSrc =
    terraMindMode === "optical"
      ? opticalImageSrc
      : terraMindMode === "sar"
      ? sarImageSrc
      : lulcMaskSrc || opticalImageSrc;

  return (
    <div className="flex flex-col rounded-[2px] border border-[#303438] overflow-hidden bg-[#101214] h-full">
      {/* Viewport Top Bar */}
      <div className="flex items-center justify-between px-3 h-9 bg-[#17191C] border-b border-[#303438] text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono">
            Spatial Viewport
          </span>
          {isTerraMind && (
            <span className="px-1.5 py-0.5 rounded-[2px] bg-[#06b6d4]/10 text-[#06b6d4] border border-[#06b6d4]/30 text-[9px] font-mono">
              TerraMind 1.0 Tiny — LULC Prediction
            </span>
          )}
          {isChangeFormer && (
            <span className="px-1.5 py-0.5 rounded-[2px] bg-[#C96D5D]/10 text-[#C96D5D] border border-[#C96D5D]/30 text-[9px] font-mono">
              ChangeFormer Difference Heatmap
            </span>
          )}
        </div>

        {/* Multi-Panel View Selector for TerraMind */}
        {isTerraMind && (
          <div className="hidden sm:flex items-center gap-1 bg-[#101214] p-0.5 rounded-[2px] border border-[#303438] text-[10px] font-mono">
            <button
              onClick={() => { setTerraMindMode("tri-panel"); resetView(); }}
              className={`px-2 py-0.5 rounded-[2px] transition-colors ${
                terraMindMode === "tri-panel"
                  ? "bg-[#06b6d4]/20 text-[#06b6d4] border border-[#06b6d4]/40 font-semibold"
                  : "text-[#92979A] hover:text-[#D7D9D9]"
              }`}
            >
              3-Panel Grid
            </button>
            <button
              onClick={() => { setTerraMindMode("optical"); resetView(); }}
              className={`px-2 py-0.5 rounded-[2px] transition-colors ${
                terraMindMode === "optical"
                  ? "bg-[#1D2023] text-[#D7D9D9] border border-[#454B50]"
                  : "text-[#92979A] hover:text-[#D7D9D9]"
              }`}
            >
              S2 Optical
            </button>
            <button
              onClick={() => { setTerraMindMode("sar"); resetView(); }}
              className={`px-2 py-0.5 rounded-[2px] transition-colors ${
                terraMindMode === "sar"
                  ? "bg-[#1D2023] text-[#D7D9D9] border border-[#454B50]"
                  : "text-[#92979A] hover:text-[#D7D9D9]"
              }`}
            >
              S1 SAR
            </button>
            <button
              onClick={() => { setTerraMindMode("lulc"); resetView(); }}
              className={`px-2 py-0.5 rounded-[2px] transition-colors ${
                terraMindMode === "lulc"
                  ? "bg-[#06b6d4]/20 text-[#06b6d4] border border-[#06b6d4]/40 font-semibold"
                  : "text-[#92979A] hover:text-[#D7D9D9]"
              }`}
            >
              LULC Mask
            </button>
          </div>
        )}

        {/* Compact Map Controls (+ / - / Reset) */}
        <div className="flex items-center gap-1 bg-[#101214] p-0.5 rounded-[2px] border border-[#303438]">
          <button
            onClick={zoomIn}
            disabled={zoom >= 4}
            className="p-1 hover:bg-[#1D2023] text-[#92979A] hover:text-[#D7D9D9] disabled:opacity-30 rounded-[2px] cursor-pointer"
            title="Zoom In"
          >
            <Plus size={11} />
          </button>
          <span className="text-[10px] text-[#D7D9D9] tabular-nums px-1 font-medium font-mono">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={zoomOut}
            disabled={zoom <= 0.75}
            className="p-1 hover:bg-[#1D2023] text-[#92979A] hover:text-[#D7D9D9] disabled:opacity-30 rounded-[2px] cursor-pointer"
            title="Zoom Out"
          >
            <Minus size={11} />
          </button>
          <div className="h-2.5 w-px bg-[#303438] mx-0.5" />
          <button
            onClick={resetView}
            className="p-1 hover:bg-[#1D2023] text-[#696E71] hover:text-[#D7D9D9] rounded-[2px] cursor-pointer"
            title="Reset Extent"
          >
            <RotateCcw size={11} />
          </button>
        </div>
      </div>

      {/* ── TERRAMIND 3-PANEL VIEW (Official Forensic Specification) ── */}
      {isTerraMind && terraMindMode === "tri-panel" ? (
        <div className="flex-1 min-h-[340px] p-2 bg-[#101214] grid grid-cols-1 md:grid-cols-3 gap-2 overflow-y-auto">
          {/* Panel 1: Sentinel-2 Optical */}
          <div className="flex flex-col rounded-[2px] border border-[#303438] bg-[#17191C] overflow-hidden">
            <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#1D2023] border-b border-[#303438]">
              <span className="text-[10px] font-semibold text-[#D7D9D9] font-mono">
                1. Sentinel-2 Optical
              </span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-[2px] bg-[#101214] text-[#A8B8A5] border border-[#303438] font-mono">
                12 Bands · 224×224
              </span>
            </div>
            <div
              onClick={() => { setTerraMindMode("optical"); }}
              className="flex-1 flex items-center justify-center p-2 bg-[#101214] cursor-pointer group relative"
              title="Click to expand Sentinel-2 Optical"
            >
              {opticalImageSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={opticalImageSrc}
                  alt="Sentinel-2 Optical (12 bands)"
                  className="max-h-[380px] w-auto aspect-square object-contain rounded-[2px] border border-[#303438] shadow-md group-hover:border-[#06b6d4] transition-colors"
                  style={{ imageRendering: "pixelated" }}
                />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center border border-dashed border-[#303438] text-[10px] text-[#696E71] font-mono">
                  Loading Sentinel-2…
                </div>
              )}
              <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-[#17191C]/90 px-1.5 py-0.5 rounded-[2px] border border-[#303438] text-[9px] text-[#D7D9D9] font-mono flex items-center gap-1">
                <Maximize2 size={9} /> Expand
              </div>
            </div>
            <div className="px-2.5 py-1 bg-[#17191C] border-t border-[#303438] text-[9px] text-[#92979A] font-mono flex items-center justify-between">
              <span>B01–B12 L2A Reflectance × 10000</span>
              <span className="text-[#696E71]">RGB True-Color Preview</span>
            </div>
          </div>

          {/* Panel 2: Sentinel-1 SAR */}
          <div className="flex flex-col rounded-[2px] border border-[#303438] bg-[#17191C] overflow-hidden">
            <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#1D2023] border-b border-[#303438]">
              <span className="text-[10px] font-semibold text-[#D7D9D9] font-mono">
                2. Sentinel-1 SAR
              </span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-[2px] bg-[#101214] text-[#A8B8A5] border border-[#303438] font-mono">
                VV + VH · 224×224
              </span>
            </div>
            <div
              onClick={() => { setTerraMindMode("sar"); }}
              className="flex-1 flex items-center justify-center p-2 bg-[#101214] cursor-pointer group relative"
              title="Click to expand Sentinel-1 SAR"
            >
              {sarImageSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sarImageSrc}
                  alt="Sentinel-1 SAR (VV+VH)"
                  className="max-h-[380px] w-auto aspect-square object-contain rounded-[2px] border border-[#303438] shadow-md group-hover:border-[#06b6d4] transition-colors"
                  style={{ imageRendering: "pixelated" }}
                />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center border border-dashed border-[#303438] text-[10px] text-[#696E71] font-mono">
                  Loading Sentinel-1…
                </div>
              )}
              <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-[#17191C]/90 px-1.5 py-0.5 rounded-[2px] border border-[#303438] text-[9px] text-[#D7D9D9] font-mono flex items-center gap-1">
                <Maximize2 size={9} /> Expand
              </div>
            </div>
            <div className="px-2.5 py-1 bg-[#17191C] border-t border-[#303438] text-[9px] text-[#92979A] font-mono flex items-center justify-between">
              <span>Scaled Linear Power → dB</span>
              <span className="text-[#696E71]">VV / VH / Ratio Dual-Pol</span>
            </div>
          </div>

          {/* Panel 3: TerraMind LULC Prediction */}
          <div className="flex flex-col rounded-[2px] border border-[#06b6d4]/40 bg-[#17191C] overflow-hidden">
            <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#06b6d4]/10 border-b border-[#06b6d4]/30">
              <span className="text-[10px] font-semibold text-[#06b6d4] font-mono">
                3. TerraMind 1.0 Tiny — LULC Prediction
              </span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-[2px] bg-[#101214] text-[#06b6d4] border border-[#06b6d4]/30 font-mono">
                10 Classes · 224×224
              </span>
            </div>
            <div
              onClick={() => { setTerraMindMode("lulc"); }}
              className="flex-1 flex items-center justify-center p-2 bg-[#101214] cursor-pointer group relative"
              title="Click to expand TerraMind LULC Prediction"
            >
              {lulcMaskSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lulcMaskSrc}
                  alt="TerraMind 1.0 Tiny LULC Prediction"
                  className="max-h-[380px] w-auto aspect-square object-contain rounded-[2px] border border-[#06b6d4]/50 shadow-md group-hover:border-[#06b6d4] transition-colors"
                  style={{ imageRendering: "pixelated" }}
                />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center border border-dashed border-[#06b6d4]/30 text-[10px] text-[#06b6d4] font-mono">
                  Loading TerraMind Prediction…
                </div>
              )}
              <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-[#17191C]/90 px-1.5 py-0.5 rounded-[2px] border border-[#303438] text-[9px] text-[#D7D9D9] font-mono flex items-center gap-1">
                <Maximize2 size={9} /> Expand
              </div>
            </div>
            <div className="px-2.5 py-1 bg-[#17191C] border-t border-[#303438] text-[9px] text-[#06b6d4] font-mono flex items-center justify-between">
              <span>Native TerraMind LULC logits → Softmax → Argmax</span>
              <span className="text-[#92979A]">Official 10-Class Palette</span>
            </div>
          </div>
        </div>
      ) : (
        /* ── SINGLE VIEWPORT SCREEN (With Zoom & Pan) ── */
        <div
          ref={containerRef}
          className="relative overflow-hidden bg-[#101214] flex-1 min-h-[320px] select-none gis-grid"
          style={{ cursor: zoom > 1 ? (isPanning ? "grabbing" : "grab") : "default" }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          role="img"
          aria-label="Satellite imagery view"
        >
          <div
            className="absolute inset-0 transition-transform duration-75"
            style={{
              transform: `translate(${translate.x}px, ${translate.y}px) scale(${zoom})`,
              transformOrigin: "center center",
            }}
          >
            {/* Base Real Satellite Imagery Raster */}
            {showOriginal && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={isTerraMind ? focusedImageSrc : defaultImageSrc}
                alt="Satellite imagery"
                className="absolute inset-0 w-full h-full object-cover"
                style={{ imageRendering: isTerraMind ? "pixelated" : "auto" }}
                draggable={false}
              />
            )}

            {/* ChangeFormer Temporal Heatmap Overlay — #C96D5D */}
            {showChangeMap && (
              <div
                className="absolute inset-0 pointer-events-none transition-opacity duration-150"
                style={{
                  background:
                    "radial-gradient(circle at 26% 42%, rgba(201, 109, 93, 0.65) 0%, transparent 38%), radial-gradient(circle at 74% 52%, rgba(201, 109, 93, 0.60) 0%, transparent 34%)",
                }}
              />
            )}

            {/* TerraMind LULC Segmentation / Inundation Mask Overlay */}
            {showMask && (
              lulcMaskSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lulcMaskSrc}
                  alt="TerraMind LULC segmentation mask"
                  className="absolute inset-0 w-full h-full object-cover opacity-60 pointer-events-none transition-opacity duration-150"
                  style={{ mixBlendMode: "screen", imageRendering: "pixelated" }}
                />
              ) : (
                <div
                  className="absolute inset-0 pointer-events-none transition-opacity duration-150"
                  style={{
                    background: isTerraMind
                      ? "linear-gradient(135deg, rgba(30, 64, 175, 0.45) 0%, rgba(22, 163, 74, 0.35) 40%, rgba(202, 138, 4, 0.35) 70%, rgba(225, 29, 72, 0.40) 100%)"
                      : "rgba(108, 154, 139, 0.40)",
                    clipPath: "polygon(0% 15%, 55% 15%, 55% 90%, 0% 90%)",
                  }}
                />
              )
            )}

            {/* Bounding Boxes */}
            {showBBoxes &&
              result.evidence.boundingBoxes.map((bb: BoundingBox) => (
                <div
                  key={bb.id}
                  className="absolute border-2 border-[#D4A84F] bg-[#D4A84F]/15 pointer-events-none transition-all"
                  style={{
                    left: `${bb.x}%`,
                    top: `${bb.y}%`,
                    width: `${bb.width}%`,
                    height: `${bb.height}%`,
                  }}
                >
                  {showLabels && (
                    <div className="absolute -top-5 left-0 px-1.5 py-0.5 bg-[#17191C]/95 border border-[#D4A84F] text-[9px] font-mono font-medium text-[#D4A84F] whitespace-nowrap shadow-md">
                      {bb.label} ({bb.confidence}%)
                    </div>
                  )}
                </div>
              ))}
          </div>

          {/* Dynamic LULC Class Legend for TerraMind */}
          {isTerraMind && showMask && (
            <div className="absolute top-2 left-2 bg-[#17191C]/95 border border-[#303438] p-2 rounded-[2px] space-y-1 z-20 text-[10px] font-mono shadow-lg max-h-56 overflow-y-auto">
              <span className="font-semibold text-[#D7D9D9] block text-[9px] uppercase border-b border-[#303438] pb-0.5">
                TerraMind LULC Regimes
              </span>
              {(result.evidence.lulcClasses && result.evidence.lulcClasses.length > 0) ? (
                result.evidence.lulcClasses.map((cls, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: cls.color }}
                    />
                    <span className="text-[#D7D9D9]">
                      {cls.class}: <span className="text-[#A8B8A5] font-semibold">{cls.percentage}%</span>
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-[#696E71]">No classes loaded</div>
              )}
            </div>
          )}

          {/* Viewport Scale Badge */}
          <div className="absolute bottom-2 right-2 bg-[#17191C]/90 px-2 py-0.5 border border-[#303438] text-[10px] text-[#92979A] font-mono">
            <span>{isTerraMind ? "224×224 · Native TerraMind Tile" : "500m · EPSG:4326"}</span>
          </div>
        </div>
      )}
    </div>
  );
}
