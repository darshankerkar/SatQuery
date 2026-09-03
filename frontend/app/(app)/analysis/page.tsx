"use client";

import { useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Play, X, ImagePlus } from "lucide-react";
import { SatQueryLogo } from "@/components/ui/SatQueryLogo";
import { setItemIDB, removeItemIDB } from "@/lib/idb";


interface DroppedImage {
  file: File;
  previewUrl: string;
  name: string;
}

function ImageDropZone({
  label,
  image,
  onImage,
  onClear,
}: {
  label: string;
  image: DroppedImage | null;
  onImage: (img: DroppedImage) => void;
  onClear: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    (file: File) => {
      const previewUrl = URL.createObjectURL(file);
      onImage({ file, previewUrl, name: file.name });
    },
    [onImage]
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  return (
    <div className="flex-1 min-w-0">
      <span className="block text-[10px] font-semibold text-[#696E71] uppercase tracking-wider mb-1.5">
        {label}
      </span>
      {image ? (
        <div className="relative rounded-[2px] border border-[#A8B8A5]/50 overflow-hidden bg-[#101214] group">
          {image.previewUrl && (
            <img
              src={image.previewUrl}
              alt={image.name}
              className="w-full h-40 object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent flex items-end p-2">
            <span className="text-[10px] text-[#D7D9D9] font-mono truncate flex-1">{image.name}</span>
          </div>
          <button
            onClick={onClear}
            className="absolute top-1.5 right-1.5 p-1 rounded-[2px] bg-[#1D2023]/80 border border-[#303438] text-[#92979A] hover:text-[#C96D5D] opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <X size={11} />
          </button>
          <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#1D2023]/80 border border-[#A8B8A5]/30 text-[9px] text-[#A8B8A5] font-mono">
            ● LOADED
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={`h-40 rounded-[2px] border-2 border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${
            dragging
              ? "border-[#A8B8A5] bg-[#1D2023]"
              : "border-[#303438] bg-[#17191C] hover:border-[#454B50] hover:bg-[#1D2023]"
          }`}
        >
          <ImagePlus size={20} className="text-[#696E71]" />
          <div className="text-center">
            <p className="text-[11px] text-[#92979A]">Drop image or <span className="text-[#A8B8A5] underline">browse</span></p>
            <p className="text-[10px] text-[#696E71] mt-0.5">GeoTIFF · JPEG · PNG · WebP</p>
          </div>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".tif,.tiff,.jpg,.jpeg,.png,.webp"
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

  const [primaryImage, setPrimaryImage] = useState<DroppedImage | null>(null);
  const [secondaryImage, setSecondaryImage] = useState<DroppedImage | null>(null);
  const [query, setQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasImage = !!primaryImage;
  const canAnalyze = hasImage && query.trim().length > 1 && !isSubmitting;

  // Detect input mode based on uploaded images
  const inputMode = !secondaryImage ? "single" : "bitemporal";

  const handleAnalyze = async () => {
    if (!canAnalyze || !primaryImage) return;
    setIsSubmitting(true);

    // readAsDataURL gives "data:image/jpeg;base64,XXX"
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

      // Store large images into IndexedDB (virtually unlimited quota)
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

      // Store lightweight context in sessionStorage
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

  const EXAMPLE_QUERIES = [
    "Identify all bulk cargo vessels and their berth positions",
    "Quantify built-up land conversion between these two dates",
    "Map flood inundation extent across agricultural parcels",
    "Detect new construction and infrastructure changes",
    "Describe the land cover and key features of this scene",
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#101214]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 h-11 border-b border-[#303438] bg-[#17191C] flex-shrink-0 text-xs">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#1D2023] border border-[#303438] text-[#A8B8A5]">
            <SatQueryLogo variant="mark" size={16} />
          </div>
          <span className="font-semibold uppercase tracking-wider text-[#D7D9D9]">
            New Analysis
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[#7E9A72] font-mono px-2 py-0.5 rounded-[2px] bg-[#1D2023] border border-[#303438]">
            ● RESNET-18 + GROQ NLP AGENT CONNECTED
          </span>
        </div>

      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5">
        <div className="max-w-3xl mx-auto space-y-5">

          {/* How it works — minimal info bar */}
          <div className="flex items-center gap-3 px-3 py-2 rounded-[2px] bg-[#17191C] border border-[#303438] text-[11px] text-[#696E71]">
            <div className="flex-shrink-0 flex items-center gap-1.5 font-mono text-[#A8B8A5]">
              <span className="px-1.5 py-0.5 rounded-[2px] bg-[#1D2023] border border-[#303438]">1</span>
              Upload image(s)
            </div>
            <span className="text-[#303438]">→</span>
            <div className="flex-shrink-0 flex items-center gap-1.5 font-mono text-[#A8B8A5]">
              <span className="px-1.5 py-0.5 rounded-[2px] bg-[#1D2023] border border-[#303438]">2</span>
              Ask anything
            </div>
            <span className="text-[#303438]">→</span>
            <div className="flex-shrink-0 flex items-center gap-1.5 font-mono text-[#A8B8A5]">
              <span className="px-1.5 py-0.5 rounded-[2px] bg-[#1D2023] border border-[#303438]">3</span>
              AI routes & analyses automatically
            </div>
          </div>

          {/* Image Upload */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider">
                Satellite Imagery
              </span>
              <span className="text-[10px] text-[#696E71]">
                {!primaryImage
                  ? "Upload 1 image for single-pass analysis, or 2 for bi-temporal / fusion"
                  : !secondaryImage
                  ? "Add a second image for change detection or sensor fusion"
                  : "Bi-temporal / dual-sensor pair ready"}
              </span>
            </div>

            <div className="flex gap-3">
              <ImageDropZone
                label={secondaryImage ? "Primary Image (T₁ / Optical)" : "Satellite Image"}
                image={primaryImage}
                onImage={setPrimaryImage}
                onClear={() => setPrimaryImage(null)}
              />
              <ImageDropZone
                label="Secondary Image (T₂ / SAR) — optional"
                image={secondaryImage}
                onImage={setSecondaryImage}
                onClear={() => setSecondaryImage(null)}
              />
            </div>
          </section>

          {/* Query Input */}
          <section className="space-y-2">
            <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block">
              Query
            </span>
            <textarea
              id="query-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={!hasImage}
              placeholder={
                hasImage
                  ? "Ask anything about the satellite image — detection, change analysis, captioning, VQA…"
                  : "Upload a satellite image to enable query input"
              }
              rows={4}
              className={`w-full bg-[#17191C] border rounded-[2px] px-3 py-2.5 text-xs text-[#D7D9D9] placeholder-[#454B50] resize-none outline-none transition-colors font-mono ${
                hasImage
                  ? "border-[#303438] focus:border-[#A8B8A5]"
                  : "border-[#303438] opacity-40 cursor-not-allowed"
              }`}
            />

            {/* Example queries */}
            {hasImage && query.trim().length === 0 && (
              <div className="space-y-1.5">
                <p className="text-[10px] text-[#696E71]">Example queries:</p>
                <div className="flex flex-wrap gap-1.5">
                  {EXAMPLE_QUERIES.map((q) => (
                    <button
                      key={q}
                      onClick={() => setQuery(q)}
                      className="text-[10px] px-2 py-1 rounded-[2px] bg-[#17191C] border border-[#303438] text-[#92979A] hover:border-[#A8B8A5] hover:text-[#D7D9D9] transition-colors text-left"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Submit */}
          <div className="flex items-center justify-between pt-2 border-t border-[#303438]">
            <div className="text-[11px] text-[#696E71]">
              {!hasImage && "Upload a satellite image to begin."}
              {hasImage && !query.trim() && "Type your question or select an example query."}
              {isSubmitting && "Encoding image payload…"}
              {canAnalyze && !isSubmitting && (
                <span>
                  {secondaryImage ? "Bi-temporal analysis" : "Single-image analysis"} →{" "}
                  <span className="text-[#A8B8A5]">Gemini validates · Groq routes</span>
                </span>
              )}
            </div>

            <button
              id="analyze-button"
              onClick={handleAnalyze}
              disabled={!canAnalyze}
              className={`flex items-center gap-1.5 px-5 py-2 rounded-[2px] text-xs font-semibold transition-colors ${
                canAnalyze
                  ? "bg-[#A8B8A5] text-[#101214] hover:bg-[#7F927C] cursor-pointer"
                  : "bg-[#1D2023] text-[#696E71] border border-[#303438] cursor-not-allowed"
              }`}
            >
              <Play size={12} fill={canAnalyze ? "#101214" : "none"} />
              {isSubmitting ? "Preparing…" : "Analyze"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
