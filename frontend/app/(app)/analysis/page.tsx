"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  ImagePlus,
  X,
  FileCode2,
  Sparkles,
  Layers,
  Sparkle,
} from "lucide-react";
import { SatQueryLogo } from "@/components/ui/SatQueryLogo";
import { setItemIDB, removeItemIDB } from "@/lib/idb";
import type { InputMode } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StagedImage {
  file: File;
  previewUrl: string;
  name: string;
  size: number;
  format: string;
}

export default function AnalysisChatPage() {
  const router = useRouter();

  const [primaryImage, setPrimaryImage] = useState<StagedImage | null>(null);
  const [secondaryImage, setSecondaryImage] = useState<StagedImage | null>(null);
  const [query, setQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDraggingOverall, setIsDraggingOverall] = useState(false);

  const primaryInputRef = useRef<HTMLInputElement>(null);
  const secondaryInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Primary image is required, secondary is optional
  const canSubmit = !!primaryImage && query.trim().length > 0 && !isSubmitting;

  // Auto-resize query textarea dynamically like ChatGPT
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [query]);

  const processFileToStaged = (file: File): StagedImage => {
    const ext = file.name.split(".").pop()?.toUpperCase() || "RASTER";
    const isTiff = file.name.match(/\.(tif|tiff|jp2)$/i);
    let previewUrl = "";
    if (!isTiff) {
      previewUrl = URL.createObjectURL(file);
    }
    return {
      file,
      previewUrl,
      name: file.name,
      size: file.size,
      format: ext,
    };
  };

  const handleGlobalDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOverall(false);
    const files = Array.from(e.dataTransfer.files);
    if (!files.length) return;

    if (!primaryImage) {
      setPrimaryImage(processFileToStaged(files[0]));
      if (files.length > 1 && !secondaryImage) {
        setSecondaryImage(processFileToStaged(files[1]));
      }
    } else if (!secondaryImage) {
      setSecondaryImage(processFileToStaged(files[0]));
    }
  };

  const handleExecute = async () => {
    if (!canSubmit || !primaryImage) return;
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

      // Derive auto-routing mode passed to backend
      let derivedMode: InputMode = "single";
      if (secondaryImage) {
        const secondaryDataUrl = await toDataUrl(secondaryImage.file);
        const secondaryB64 = stripPrefix(secondaryDataUrl);
        const secondaryMime = secondaryImage.file.type || "image/jpeg";
        await setItemIDB("satquery_secondary_b64", secondaryB64);
        await setItemIDB("satquery_secondary_dataurl", secondaryDataUrl);
        await setItemIDB("satquery_secondary_mime", secondaryMime);
        derivedMode = "bitemporal";
      } else {
        await removeItemIDB("satquery_secondary_b64");
        await removeItemIDB("satquery_secondary_dataurl");
        await removeItemIDB("satquery_secondary_mime");
      }

      sessionStorage.setItem(
        "satquery_analysis_context",
        JSON.stringify({ query: query.trim(), inputMode: derivedMode })
      );

      router.push(`/processing?mode=${derivedMode}`);
    } catch (e) {
      console.error("Raster staging error:", e);
      setIsSubmitting(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const SUGGESTIONS = [
    "What type of land and infrastructure is visible in this scene?",
    "Detect built-up structures and identify infrastructure expansion",
    "Identify and locate all vessels, runways, and harbour structures",
    "Quantify land conversion and changes between two timestamps",
    "Perform SAR / multispectral cross-modal feature analysis",
  ];

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOverall(true);
      }}
      onDragLeave={() => setIsDraggingOverall(false)}
      onDrop={handleGlobalDrop}
      className="flex flex-col h-full bg-[#101214] text-[#D7D9D9] font-sans selection:bg-[#A8B8A5]/30 relative overflow-hidden"
    >
      {/* Drag Overlay Backdrop */}
      {isDraggingOverall && (
        <div className="absolute inset-0 z-50 bg-[#101214]/90 border-2 border-dashed border-[#A8B8A5] flex flex-col items-center justify-center pointer-events-none gap-3">
          <div className="w-14 h-14 rounded-full bg-[#1D2023] border border-[#A8B8A5] flex items-center justify-center text-[#A8B8A5] animate-bounce">
            <ImagePlus size={24} />
          </div>
          <p className="text-sm font-semibold text-[#D7D9D9]">Drop Satellite Raster to Attach</p>
          <span className="text-xs font-mono text-[#92979A]">GeoTIFF · JPEG · PNG · WebP · JP2</span>
        </div>
      )}

      {/* Sleek Minimal Header */}
      <header className="flex items-center justify-between px-4 sm:px-6 h-12 border-b border-[#24272B] bg-[#141618]/90 backdrop-blur-md shrink-0 z-20">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-sm bg-[#1D2023] border border-[#303438] flex items-center justify-center text-[#A8B8A5] shadow-inner">
            <SatQueryLogo variant="mark" size={18} />
          </div>
          <span className="text-xs font-semibold tracking-wide text-[#E1E3E4]">
            SatQuery Copilot
          </span>
          <span className="text-[9px] font-mono px-2 py-0.5 rounded-[3px] bg-[#1A261A] text-[#7E9A72] border border-[#7E9A72]/30">
            AUTO-ROUTING AI
          </span>
        </div>

        <div className="flex items-center gap-2 text-[10px] font-mono text-[#7E9A72]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7E9A72] animate-pulse" />
          <span className="hidden sm:inline">MULTIMODAL RS ENGINES ONLINE</span>
        </div>
      </header>

      {/* Main ChatGPT-style Conversation / Staging Stage */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 flex flex-col justify-between max-w-4xl w-full mx-auto">
        
        {/* Center Stage / Greeting */}
        <div className="flex-1 flex flex-col items-center justify-center my-auto text-center space-y-6 max-w-xl mx-auto py-4">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-b from-[#1E2328] to-[#14171A] border border-[#303438] flex items-center justify-center shadow-lg">
              <SatQueryLogo variant="mark" size={36} />
            </div>
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#101214] border border-[#303438] flex items-center justify-center text-[#7E9A72]">
              <Sparkles size={11} />
            </div>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-semibold text-[#EDEDED] tracking-tight">
              What satellite insight would you like to uncover?
            </h1>
            <p className="text-xs sm:text-sm text-[#8E9498] leading-relaxed">
              Upload primary satellite imagery, attach a second raster if comparing or fusing sensors, and ask in plain language.
            </p>
          </div>

          {/* Quick Suggested Prompts Pills */}
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {SUGGESTIONS.map((sug, i) => (
              <button
                key={i}
                onClick={() => {
                  setQuery(sug);
                  textareaRef.current?.focus();
                }}
                className="text-[11px] px-3 py-1.5 rounded-xl bg-[#17191C] border border-[#2B2F33] hover:border-[#454C52] text-[#9EA3A6] hover:text-[#EDEDED] transition-colors text-left"
              >
                &ldquo;{sug}&rdquo;
              </button>
            ))}
          </div>
        </div>

        {/* ─────────────────────────────────────────────────────────────
            ChatGPT-style Unified Prompt & Dual Image Upload Composer
            ───────────────────────────────────────────────────────────── */}
        <div className="w-full space-y-2 pt-4">

          {/* Staged Imagery Tray inside / above the Composer */}
          <div className="space-y-2">
            
            {/* When no primary raster uploaded: Distinct indicator */}
            {!primaryImage && (
              <div className="flex items-center justify-between px-3 py-2 rounded-md bg-[#181B1E]/90 border border-[#2F343A] text-xs">
                <div className="flex items-center gap-2 text-[#A8B8A5]">
                  <ImagePlus size={15} />
                  <span className="font-medium text-[#D7D9D9]">
                    Primary Satellite Raster Required
                  </span>
                </div>
                <span className="text-[10px] font-mono text-[#7B8185]">
                  GeoTIFF · JPEG · PNG · WebP · JP2
                </span>
              </div>
            )}

            {/* Dual Staged Raster Upload Slots (Primary Required + Secondary Optional) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              
              {/* 1. Primary Image Slot (Mandatory) */}
              {primaryImage ? (
                <div className="relative flex items-center gap-3 p-2.5 rounded-md bg-[#191C20] border border-[#343A42] overflow-hidden group">
                  <div className="w-14 h-14 rounded-sm bg-[#121417] border border-[#2E333A] overflow-hidden shrink-0 flex items-center justify-center relative">
                    {primaryImage.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={primaryImage.previewUrl}
                        alt={primaryImage.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FileCode2 size={22} className="text-[#A8B8A5]" />
                    )}
                    <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] font-mono text-center text-[#A8B8A5] py-0.5">
                      {primaryImage.format}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 pr-6">
                    <p className="text-xs font-medium text-[#EDEDED] truncate">
                      {primaryImage.name}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] font-mono text-[#82888D] mt-0.5">
                      <span className="text-[#A8B8A5] font-semibold">
                        Primary Raster
                      </span>
                      <span>•</span>
                      <span>{formatFileSize(primaryImage.size)}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setPrimaryImage(null)}
                    className="absolute right-2 top-2 p-1 text-[#787E84] hover:text-[#C96D5D] hover:bg-[#252A30] rounded-[3px] transition-colors cursor-pointer"
                    title="Remove raster"
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => primaryInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 p-3 rounded-md border border-dashed border-[#343A42] hover:border-[#A8B8A5] bg-[#15171A]/70 hover:bg-[#1C2024] cursor-pointer transition-all text-xs text-[#8E9498] hover:text-[#EDEDED]"
                >
                  <ImagePlus size={15} className="text-[#A8B8A5]" />
                  <span>
                    Upload Primary Satellite Image
                  </span>
                </div>
              )}

              {/* 2. Secondary Image Slot (Optional — For Bi-Temporal / SAR) */}
              {secondaryImage ? (
                <div className="relative flex items-center gap-3 p-2.5 rounded-md bg-[#191C20] border border-[#343A42] overflow-hidden group">
                  <div className="w-14 h-14 rounded-sm bg-[#121417] border border-[#2E333A] overflow-hidden shrink-0 flex items-center justify-center relative">
                    {secondaryImage.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={secondaryImage.previewUrl}
                        alt={secondaryImage.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FileCode2 size={22} className="text-[#38bdf8]" />
                    )}
                    <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] font-mono text-center text-[#38bdf8] py-0.5">
                      {secondaryImage.format}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 pr-6">
                    <p className="text-xs font-medium text-[#EDEDED] truncate">
                      {secondaryImage.name}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] font-mono text-[#82888D] mt-0.5">
                      <span className="text-[#38bdf8] font-semibold">
                        Secondary Raster (Optional)
                      </span>
                      <span>•</span>
                      <span>{formatFileSize(secondaryImage.size)}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setSecondaryImage(null)}
                    className="absolute right-2 top-2 p-1 text-[#787E84] hover:text-[#C96D5D] hover:bg-[#252A30] rounded-[3px] transition-colors cursor-pointer"
                    title="Remove raster"
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => secondaryInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 p-3 rounded-md border border-dashed border-[#2F343A] hover:border-[#38bdf8]/70 bg-[#15171A]/40 hover:bg-[#1C2024] cursor-pointer transition-all text-xs text-[#757B80] hover:text-[#D7D9D9]"
                >
                  <ImagePlus size={15} className="text-[#38bdf8]/70" />
                  <span>
                    Upload Second Raster <span className="text-[10px] text-[#5C6267] font-mono">(Optional • Bi-Temporal / SAR)</span>
                  </span>
                </div>
              )}

            </div>

            {/* Hidden Input Triggers */}
            <input
              ref={primaryInputRef}
              type="file"
              accept=".tif,.tiff,.jpg,.jpeg,.png,.webp,.jp2"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setPrimaryImage(processFileToStaged(f));
              }}
            />
            <input
              ref={secondaryInputRef}
              type="file"
              accept=".tif,.tiff,.jpg,.jpeg,.png,.webp,.jp2"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setSecondaryImage(processFileToStaged(f));
              }}
            />
          </div>

          {/* ChatGPT Prompt Bar Box */}
          <div className="relative rounded-xl bg-[#171A1D] border border-[#2E333A] focus-within:border-[#4B525C] shadow-xl transition-all p-2.5">
            <textarea
              ref={textareaRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (canSubmit) handleExecute();
                }
              }}
              rows={1}
              placeholder={
                primaryImage
                  ? "Ask anything about this satellite imagery… (e.g. detect changes, count vessels, describe scene)"
                  : "Attach primary satellite raster above, then type your natural-language question…"
              }
              className="w-full bg-transparent text-xs sm:text-sm text-[#EDEDED] placeholder-[#6E747A] resize-none outline-none max-h-44 pr-12 pl-1 py-1"
            />

            {/* Bottom Actions Row inside Input Box */}
            <div className="flex items-center justify-between pt-2 border-t border-[#23272C] mt-1 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!primaryImage) primaryInputRef.current?.click();
                    else secondaryInputRef.current?.click();
                  }}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-sm bg-[#1F2328] hover:bg-[#282E34] border border-[#323840] text-[11px] font-medium text-[#A8B8A5] hover:text-[#D7D9D9] transition-colors cursor-pointer"
                  title="Attach imagery file"
                >
                  <ImagePlus size={13} />
                  <span>{primaryImage && !secondaryImage ? "Attach Second Image (Optional)" : "Attach Image"}</span>
                </button>
              </div>

              {/* Submit Button (ChatGPT Style Round Icon) */}
              <button
                type="button"
                onClick={handleExecute}
                disabled={!canSubmit}
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer",
                  canSubmit
                    ? "bg-[#D7D9D9] text-[#101214] hover:bg-white shadow-md hover:scale-105"
                    : "bg-[#23272C] text-[#555B61] cursor-not-allowed opacity-60"
                )}
                title={canSubmit ? "Execute Analysis" : "Upload primary raster and enter query to execute"}
                aria-label="Submit query"
              >
                <ArrowUp size={16} strokeWidth={2.4} />
              </button>
            </div>
          </div>

          <p className="text-center text-[10px] text-[#63686D] font-mono tracking-tight pt-1">
            SatQuery AI dynamically routes queries to ResNet-18, ChangeFormer &amp; TerraMind models.
          </p>
        </div>

      </main>
    </div>
  );
}
