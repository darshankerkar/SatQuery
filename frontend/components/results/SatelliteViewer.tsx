"use client";

import { useState, useCallback, useRef } from "react";
import {
  Plus,
  Minus,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AnalysisResult, EvidenceLayerType, BoundingBox } from "@/lib/types";

interface SatelliteViewerProps {
  result: AnalysisResult;
  activeImageSrc: string;
  visibleLayers: Set<EvidenceLayerType>;
}

export function SatelliteViewer({ result, activeImageSrc, visibleLayers }: SatelliteViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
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

  const imageSrc = activeImageSrc || result.imagePrimary || "/mock/mumbai-t2.jpg";

  return (
    <div className="flex flex-col rounded-[2px] border border-[#303438] overflow-hidden bg-[#101214] h-full">
      {/* Viewport Top Bar */}
      <div className="flex items-center justify-between px-3 h-8 bg-[#17191C] border-b border-[#303438] text-xs">
        <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider">
          Satellite View
        </span>

        {/* Compact Map Controls (+ / - / Reset) */}
        <div className="flex items-center gap-1 bg-[#101214] p-0.5 rounded-[2px] border border-[#303438]">
          <button
            onClick={zoomIn}
            disabled={zoom >= 4}
            className="p-1 hover:bg-[#1D2023] text-[#92979A] hover:text-[#D7D9D9] disabled:opacity-30 rounded-[2px]"
            title="Zoom In"
          >
            <Plus size={11} />
          </button>
          <span className="text-[10px] text-[#D7D9D9] tabular-nums px-1 font-medium">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={zoomOut}
            disabled={zoom <= 0.75}
            className="p-1 hover:bg-[#1D2023] text-[#92979A] hover:text-[#D7D9D9] disabled:opacity-30 rounded-[2px]"
            title="Zoom Out"
          >
            <Minus size={11} />
          </button>
          <div className="h-2.5 w-px bg-[#303438] mx-0.5" />
          <button
            onClick={resetView}
            className="p-1 hover:bg-[#1D2023] text-[#696E71] hover:text-[#D7D9D9] rounded-[2px]"
            title="Reset Extent"
          >
            <RotateCcw size={11} />
          </button>
        </div>
      </div>

      {/* Viewport Canvas Screen */}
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
          {/* Base Real/Mock Satellite Imagery Raster */}
          {showOriginal && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageSrc}
              alt="Satellite imagery"
              className="absolute inset-0 w-full h-full object-cover"
              draggable={false}
            />
          )}

          {/* Change Detection Overlay — #C96D5D */}
          {showChangeMap && (
            <div
              className="absolute inset-0 pointer-events-none transition-opacity duration-150"
              style={{
                background:
                  "radial-gradient(circle at 24% 45%, rgba(201, 109, 93, 0.55) 0%, transparent 35%), radial-gradient(circle at 78% 48%, rgba(201, 109, 93, 0.50) 0%, transparent 30%)",
              }}
            />
          )}

          {/* Segmentation Mask Overlay — #6C9A8B */}
          {showMask && (
            <div
              className="absolute inset-0 pointer-events-none transition-opacity duration-150"
              style={{
                backgroundColor: "rgba(108, 154, 139, 0.40)",
                clipPath: "polygon(5% 20%, 45% 20%, 45% 85%, 5% 85%)",
              }}
            />
          )}

          {/* Bounding Boxes — #D4A84F */}
          {showBBoxes &&
            result.evidence.boundingBoxes.map((bb: BoundingBox) => (
              <div
                key={bb.id}
                className="absolute border-2 border-[#D4A84F] bg-[#D4A84F]/15 pointer-events-none"
                style={{
                  left: `${bb.x}%`,
                  top: `${bb.y}%`,
                  width: `${bb.width}%`,
                  height: `${bb.height}%`,
                }}
              >
                {showLabels && (
                  <div className="absolute -top-4 left-0 px-1 py-0.2 bg-[#17191C] border border-[#D4A84F] text-[9px] font-medium text-[#D4A84F] whitespace-nowrap">
                    {bb.label} ({bb.confidence}%)
                  </div>
                )}
              </div>
            ))}
        </div>

        {/* Viewport Scale Badge */}
        <div className="absolute bottom-2 right-2 bg-[#17191C]/90 px-2 py-0.5 border border-[#303438] text-[10px] text-[#92979A]">
          <span>500m</span>
        </div>
      </div>
    </div>
  );
}
