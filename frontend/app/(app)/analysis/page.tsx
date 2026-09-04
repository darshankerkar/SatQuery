"use client";

import { useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Play, X, ImagePlus, FileCode2, Info } from "lucide-react";
import { SatQueryLogo } from "@/components/ui/SatQueryLogo";
import { InputModeSelector } from "@/components/upload/InputModeSelector";
import { setItemIDB, removeItemIDB } from "@/lib/idb";
import type { InputMode } from "@/lib/types";

interface DroppedImage {
  file: File;
  previewUrl: string;
  name: string;
  size: number;
  format: string;
}

function ImageDropZone({
  label,
  sublabel,
  accentColor = "#A8B8A5",
  acceptedFormats = ".tif,.tiff,.jpg,.jpeg,.png,.webp,.jp2",
  image,
  onImage,
  onClear,
}: {
  label: string;
  sublabel?: string;
  accentColor?: string;
  acceptedFormats?: string;
  image: DroppedImage | null;
  onImage: (img: DroppedImage) => void;
  onClear: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    (file: File) => {
      const ext = file.name.split(".").pop()?.toUpperCase() || "IMG";
      const isTiff = file.name.match(/\.(tif|tiff|jp2)$/i);
      // For standard images generate blob preview, for tiff create fallback raster indicator
      let previewUrl = "";
      if (!isTiff) {
        previewUrl = URL.createObjectURL(file);
      }
      onImage({
        file,
        previewUrl,
        name: file.name,
        size: file.size,
        format: ext,
      });
    },
    [onImage]
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-semibold text-[#D7D9D9] uppercase tracking-wider">
          {label}
        </span>
        {sublabel && (
          <span className="text-[9px] text-[#696E71] font-mono">
            {sublabel}
          </span>
        )}
      </div>

      {image ? (
        <div className="relative rounded-[2px] border border-[#303438] overflow-hidden bg-[#101214] h-40 group flex flex-col justify-between p-3">
          {image.previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image.previewUrl}
              alt={image.name}
              className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#17191C] gap-1.5 p-4 text-center">
              <FileCode2 size={24} style={{ color: accentColor }} />
              <p className="text-xs font-mono font-medium text-[#D7D9D9] truncate max-w-[200px]">
                {image.name}
              </p>
              <span className="text-[10px] text-[#696E71] font-mono">
                Multispectral GeoTIFF / JP2 Stream ({formatSize(image.size)})
              </span>

            </div>
          )}

          {/* Top Badges */}
          <div className="relative z-10 flex items-center justify-between">
            <span
              className="px-1.5 py-0.5 rounded-[2px] text-[9px] font-mono font-semibold"
              style={{ backgroundColor: `${accentColor}20`, color: accentColor, border: `1px solid ${accentColor}40` }}
            >
              ● {image.format} STAGED
            </span>
            <button
              onClick={onClear}
              className="p-1 rounded-[2px] bg-[#101214]/90 border border-[#303438] text-[#92979A] hover:text-[#C96D5D] transition-colors cursor-pointer"
              title="Remove image"
            >
              <X size={11} />
            </button>
          </div>

          {/* Bottom Info Bar */}
          <div className="relative z-10 bg-[#101214]/90 p-1.5 rounded-[2px] border border-[#303438] flex items-center justify-between text-[10px] font-mono">
            <span className="text-[#D7D9D9] truncate pr-2">{image.name}</span>
            <span className="text-[#696E71] shrink-0">{formatSize(image.size)}</span>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={`h-40 rounded-[2px] border-2 border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors p-4 text-center ${
            dragging
              ? "border-[#A8B8A5] bg-[#1D2023]"
              : "border-[#303438] bg-[#17191C] hover:border-[#454B50] hover:bg-[#1D2023]"
          }`}
        >
          <ImagePlus size={20} className="text-[#696E71]" />
          <div>
            <p className="text-[11px] text-[#92979A]">
              Drop {label} or <span className="underline" style={{ color: accentColor }}>browse</span>
            </p>
            <p className="text-[10px] text-[#696E71] mt-0.5 font-mono">
              GeoTIFF · JPEG · PNG · WebP · JP2
            </p>
          </div>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={acceptedFormats}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processFile(f);
        }}
      />
    </div>
  );
}

export default function AnalysisPage() {
  const router = useRouter();

  const [inputMode, setInputMode] = useState<InputMode>("single");
  const [primaryImage, setPrimaryImage] = useState<DroppedImage | null>(null);
  const [secondaryImage, setSecondaryImage] = useState<DroppedImage | null>(null);
  const [query, setQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Requirements by mode
  const isSingle = inputMode === "single";
  const isBiTemporal = inputMode === "bitemporal";
  const isOpticalSar = inputMode === "optical-sar";

  const hasRequiredImages = isSingle
    ? !!primaryImage
    : !!primaryImage && !!secondaryImage;

  const canAnalyze = hasRequiredImages && query.trim().length > 1 && !isSubmitting;

  const handleAnalyze = async () => {
    if (!canAnalyze || !primaryImage) return;
    setIsSubmitting(true);

    const toDataUrl = (f: File): Promise<string> =>
      new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result as string);
        r.onerror = rej;
        r.readAsDataURL(f);
      });
    const stripPrefix = (dataUrl: string) => dataUrl.split(",")[1];

    try {
      const primaryDataUrl = await toDataUrl(primaryImage.file);
      const primaryB64 = stripPrefix(primaryDataUrl);
      const primaryMime = primaryImage.file.type || "image/jpeg";

      await setItemIDB("satquery_primary_b64", primaryB64);
      await setItemIDB("satquery_primary_dataurl", primaryDataUrl);
      await setItemIDB("satquery_primary_mime", primaryMime);

      if (secondaryImage) {
        const secondaryDataUrl = await toDataUrl(secondaryImage.file);
        const secondaryB64 = stripPrefix(secondaryDataUrl);
        const secondaryMime = secondaryImage.file.type || "image/jpeg";
        await setItemIDB("satquery_secondary_b64", secondaryB64);
        await setItemIDB("satquery_secondary_dataurl", secondaryDataUrl);
        await setItemIDB("satquery_secondary_mime", secondaryMime);
      } else {
        await removeItemIDB("satquery_secondary_b64");
        await removeItemIDB("satquery_secondary_dataurl");
        await removeItemIDB("satquery_secondary_mime");
      }

      sessionStorage.setItem(
        "satquery_analysis_context",
        JSON.stringify({ query, inputMode })
      );
    } catch (e) {
      console.error("Image encoding error:", e);
    }

    setIsSubmitting(false);
    router.push(`/processing?mode=${inputMode}`);
  };

  const getExampleQueries = () => {
    if (isBiTemporal) {
      return [
        "Has the built-up area increased between these dates, and where?",
        "Quantify urban sprawl and infrastructure modifications between T1 and T2",
        "Highlight all construction and cleared land differences in hectares",
      ];
    }
    if (isOpticalSar) {
      return [
        "Identify built-up and water-covered regions using optical and radar fusion",
        "Perform cross-modal LULC segmentation and detect flood inundation through cloud cover",
        "Disentangle surface roughness from optical vegetation indices across the AOI",
      ];
    }
    return [
      "What type of land and infrastructure is visible in this scene?",
      "Identify and locate all vessels and harbour berths with bounding boxes",
      "Describe this satellite image in detail and summarize land-cover partitions",
    ];
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#101214]">
      {/* Header Bar */}
      <div className="flex items-center justify-between px-4 h-11 border-b border-[#303438] bg-[#17191C] shrink-0 text-xs">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#1D2023] border border-[#303438] text-[#A8B8A5]">
            <SatQueryLogo variant="mark" size={16} />
          </div>
          <span className="font-semibold uppercase tracking-wider text-[#D7D9D9]">
            Multimodal Analysis Console
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[#7E9A72] font-mono px-2 py-0.5 rounded-[2px] bg-[#1D2023] border border-[#303438]">
            ● 4 SPECIALIST ENGINES ACTIVE
          </span>
        </div>
      </div>

      {/* Main Workspace Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-3xl mx-auto space-y-5">
          
          {/* Workflow Mode Selector */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono">
                1. Select Analysis Modality
              </span>
              <span className="text-[10px] text-[#696E71]">
                {isSingle && "Single Raster: VQA · Captioning · Grounding"}
                {isBiTemporal && "Two Epochs: ChangeFormer Change Detection"}
                {isOpticalSar && "Cross-Modal: TerraMind Optical-SAR Fusion"}
              </span>
            </div>
            <InputModeSelector value={inputMode} onChange={setInputMode} />
          </section>

          {/* Dynamic Image Dropzones based on mode */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono">
                2. Upload Satellite Imagery
              </span>
              <span className="text-[10px] text-[#92979A]">
                Supports GeoTIFF (.tif), PNG, JPEG, WebP, JP2
              </span>
            </div>

            {isSingle && (
              <div className="flex gap-3">
                <ImageDropZone
                  label="Satellite Raster"
                  sublabel="Optical / Multispectral / SAR"
                  accentColor="#A8B8A5"
                  image={primaryImage}
                  onImage={setPrimaryImage}
                  onClear={() => setPrimaryImage(null)}
                />
              </div>
            )}

            {isBiTemporal && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ImageDropZone
                  label="Baseline Image (T₁)"
                  sublabel="Earlier Date Pass"
                  accentColor="#38bdf8"
                  image={primaryImage}
                  onImage={setPrimaryImage}
                  onClear={() => setPrimaryImage(null)}
                />
                <ImageDropZone
                  label="Surveillance Image (T₂)"
                  sublabel="Later Date Pass"
                  accentColor="#f43f5e"
                  image={secondaryImage}
                  onImage={setSecondaryImage}
                  onClear={() => setSecondaryImage(null)}
                />
              </div>
            )}

            {isOpticalSar && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ImageDropZone
                  label="Sentinel-2 Optical Raster"
                  sublabel="12-Band Multispectral"
                  accentColor="#06b6d4"
                  image={primaryImage}
                  onImage={setPrimaryImage}
                  onClear={() => setPrimaryImage(null)}
                />
                <ImageDropZone
                  label="Sentinel-1 SAR Radar Raster"
                  sublabel="C-Band VV/VH Polarimetry"
                  accentColor="#f59e0b"
                  image={secondaryImage}
                  onImage={setSecondaryImage}
                  onClear={() => setSecondaryImage(null)}
                />
              </div>
            )}
          </section>

          {/* Natural-Language Query Input */}
          <section className="space-y-2">
            <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono block">
              3. Ask Natural-Language Question
            </span>
            <textarea
              id="query-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={!hasRequiredImages}
              placeholder={
                hasRequiredImages
                  ? "Ask anything in plain language — e.g., 'Has the built-up area increased and where?', 'Identify water bodies', or 'Describe the scene'..."
                  : "Upload required satellite imagery above to activate query input"
              }
              rows={3}
              className={`w-full bg-[#17191C] border rounded-[2px] px-3 py-2.5 text-xs text-[#D7D9D9] placeholder-[#454B50] resize-none outline-none transition-colors font-mono ${
                hasRequiredImages
                  ? "border-[#303438] focus:border-[#A8B8A5]"
                  : "border-[#303438] opacity-40 cursor-not-allowed"
              }`}
            />

            {/* Example Queries */}
            {hasRequiredImages && query.trim().length === 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[10px] text-[#696E71] flex items-center gap-1 font-mono">
                  <Info size={11} />
                  <span>Suggested queries for this modality:</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {getExampleQueries().map((q, i) => (
                    <button
                      key={i}
                      onClick={() => setQuery(q)}
                      className="text-[10px] px-2.5 py-1 rounded-[2px] bg-[#17191C] border border-[#303438] text-[#92979A] hover:border-[#A8B8A5] hover:text-[#D7D9D9] transition-colors text-left font-mono"
                    >
                      &ldquo;{q}&rdquo;
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Execution Action Bar */}
          <div className="flex items-center justify-between pt-3 border-t border-[#303438]">
            <div className="text-[11px] text-[#696E71]">
              {!hasRequiredImages && (
                <span>
                  {isSingle
                    ? "Upload satellite image to begin."
                    : isBiTemporal
                    ? "Upload both T₁ and T₂ satellite passes for change analysis."
                    : "Upload both Optical and SAR raster layers for sensor fusion."}
                </span>
              )}
              {hasRequiredImages && !query.trim() && "Enter a question or click a suggested query above."}
              {canAnalyze && !isSubmitting && (
                <span className="text-[#A8B8A5] font-mono">
                  ● Ready for Agentic Orchestration &amp; Neural Engine Execution
                </span>
              )}
              {isSubmitting && "Staging rasters and dispatching to neural pipeline…"}
            </div>

            <button
              id="analyze-button"
              onClick={handleAnalyze}
              disabled={!canAnalyze}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-[2px] text-xs font-semibold transition-all shadow-md ${
                canAnalyze
                  ? "bg-[#A8B8A5] text-[#101214] hover:bg-[#7F927C] cursor-pointer"
                  : "bg-[#1D2023] text-[#696E71] border border-[#303438] cursor-not-allowed"
              }`}
            >
              <Play size={12} fill={canAnalyze ? "#101214" : "none"} />
              <span>{isSubmitting ? "Processing…" : "Analyze Satellite Imagery"}</span>
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
