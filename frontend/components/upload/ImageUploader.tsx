"use client";

import { useCallback, useState } from "react";
import { Upload, X, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UploadedImage, ImageModality } from "@/lib/types";
import { SatelliteLoader } from "@/components/ui/SatelliteLoader";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/tiff", "image/webp", "image/gif"];
const MAX_SIZE_MB = 100;

interface ImageUploaderProps {
  label: string;
  sublabel?: string;
  value: UploadedImage | null;
  onChange: (image: UploadedImage | null) => void;
  /** Called with the raw File whenever a new file is selected. Called with null on remove. */
  onFile?: (file: File | null) => void;
  defaultModality?: ImageModality;
  showModalityBadge?: boolean;
  className?: string;
}

type UploadState = "idle" | "dragging" | "loading" | "done" | "error";

export function ImageUploader({
  label,
  sublabel,
  value,
  onChange,
  onFile,
  defaultModality = "optical",
  showModalityBadge = true,
  className,
}: ImageUploaderProps) {
  const [uploadState, setUploadState] = useState<UploadState>(value ? "done" : "idle");
  const [error, setError] = useState<string | null>(null);

  const processFile = useCallback(
    (file: File) => {
      setError(null);
      if (!ACCEPTED_TYPES.includes(file.type) && !file.name.match(/\.(tif|tiff|jp2)$/i)) {
        setError("Unsupported format. Use GeoTIFF, JP2, JPEG, PNG, or WebP.");
        setUploadState("error");
        return;
      }

      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        setError(`File too large. Max ${MAX_SIZE_MB} MB.`);
        setUploadState("error");
        return;
      }
      setUploadState("loading");
      const previewUrl = URL.createObjectURL(file);
      setTimeout(() => {
        const img: UploadedImage = {
          id: `img-${Date.now()}`,
          name: file.name,
          sizeBytes: file.size,
          previewUrl,
          modality: defaultModality,
        };
        onChange(img);
        onFile?.(file); // expose raw File to parent
        setUploadState("done");
      }, 250);
    },
    [onChange, onFile, defaultModality]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setUploadState("idle");
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) processFile(file);
      e.target.value = "";
    },
    [processFile]
  );

  const handleRemove = () => {
    if (value?.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(value.previewUrl);
    onChange(null);
    onFile?.(null); // clear raw file in parent
    setUploadState("idle");
    setError(null);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Resolve image source (real upload or mock preset)
  const resolveImageSrc = (img: UploadedImage) => {
    if (img.previewUrl && img.previewUrl.length > 0) return img.previewUrl;
    if (img.name.includes("T1")) return "/mock/mumbai-t1.jpg";
    if (img.name.includes("T2")) return "/mock/mumbai-t2.jpg";
    if (img.name.includes("LISS4") || img.name.includes("Optical")) return "/mock/mumbai-t1.jpg";
    if (img.name.includes("RISAT1") || img.name.includes("SAR")) return "/mock/kaziranga-flood.jpg";
    if (img.name.includes("Vizag") || img.name.includes("WV3")) return "/mock/vizag-port.jpg";
    return "/mock/mumbai-t2.jpg";
  };

  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-medium text-[#D7D9D9]">
            {label}
          </span>
          {sublabel && (
            <span className="ml-2 text-[11px] text-[#696E71]">{sublabel}</span>
          )}
        </div>
        {showModalityBadge && (
          <span className="text-[10px] px-1 py-0.2 rounded-[2px] border border-[#303438] bg-[#1D2023] text-[#92979A] uppercase">
            {value ? value.modality : defaultModality}
          </span>
        )}
      </div>

      {!value ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setUploadState("dragging"); }}
          onDragLeave={() => setUploadState(error ? "error" : "idle")}
          onDrop={handleDrop}
          className={cn(
            "relative flex flex-col items-center justify-center gap-1.5 h-36 rounded-[2px] border border-dashed transition-colors cursor-pointer bg-[#101214]",
            uploadState === "dragging"
              ? "border-[#A8B8A5] bg-[#1D2023]"
              : uploadState === "error"
              ? "border-[#A66B6B] bg-[#A66B6B]/5"
              : "border-[#303438] hover:border-[#454B50] hover:bg-[#17191C]"
          )}
          role="button"
          tabIndex={0}
          aria-label={`Upload ${label}`}
          onClick={() => document.getElementById(`file-input-${label}`)?.click()}
        >
          <input
            id={`file-input-${label}`}
            type="file"
            accept=".jpg,.jpeg,.png,.tif,.tiff,.webp,.jp2"
            className="hidden"
            onChange={handleFileInput}
            aria-hidden="true"
          />


          {uploadState === "loading" ? (
            <SatelliteLoader
              label="Ingesting raster layer…"
              sublabel="EXTRACTING GEOTIFF METADATA"
              size="sm"
            />
          ) : uploadState === "error" ? (
            <>
              <AlertCircle size={16} className="text-[#A66B6B]" />
              <p className="text-xs text-[#A66B6B] text-center px-3">{error}</p>
            </>
          ) : (
            <>
              <Upload size={14} className="text-[#696E71]" />
              <div className="text-center">
                <p className="text-xs text-[#D7D9D9]">
                  Drop image here or <span className="text-[#B7C2B5] underline">browse</span>
                </p>
                <p className="text-[10px] text-[#696E71] mt-0.5">
                  GeoTIFF, PNG, JPEG · Max {MAX_SIZE_MB} MB
                </p>
              </div>
            </>
          )}
        </div>
      ) : (
        /* Image Thumbnail Card with Real Satellite Imagery */
        <div className="relative rounded-[2px] border border-[#303438] bg-[#101214] overflow-hidden h-36 group">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolveImageSrc(value)}
            alt={value.name}
            className="w-full h-full object-cover"
          />

          {/* Top metadata badge */}
          <div className="absolute top-2 left-2 flex items-center gap-1.5 text-[10px]">
            <span className="px-1.5 py-0.2 rounded-[2px] bg-[#17191C]/90 border border-[#303438] text-[#D7D9D9] font-medium">
              {value.telemetry?.platform ?? "Raster Layer"}
            </span>
            <span className="px-1.5 py-0.2 rounded-[2px] bg-[#17191C]/90 border border-[#303438] text-[#7E9A72]">
              Ready
            </span>
          </div>

          {/* Bottom filename bar */}
          <div className="absolute bottom-2 left-2 right-2 text-[11px] text-[#92979A] bg-[#17191C]/90 p-1.5 rounded-[2px] border border-[#303438] flex justify-between items-center">
            <span className="text-[#D7D9D9] truncate font-medium">{value.name}</span>
            <span className="text-[10px] text-[#696E71] flex-shrink-0 ml-2">{formatSize(value.sizeBytes)}</span>
          </div>

          {/* Hover remove */}
          <div className="absolute inset-0 bg-[#101214]/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <button
              onClick={handleRemove}
              className="flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[#1D2023] border border-[#A66B6B]/60 text-xs text-[#A66B6B] hover:bg-[#A66B6B]/10 transition-colors"
            >
              <X size={11} />
              Remove
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
