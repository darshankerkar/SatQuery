"use client";

import { ImageUploader } from "./ImageUploader";
import type { UploadedImage } from "@/lib/types";

interface BiTemporalUploaderProps {
  before: UploadedImage | null;
  after: UploadedImage | null;
  onBeforeChange: (img: UploadedImage | null) => void;
  onAfterChange: (img: UploadedImage | null) => void;
  onBeforeFile?: (file: File | null) => void;
  onAfterFile?: (file: File | null) => void;
}

export function BiTemporalUploader({
  before,
  after,
  onBeforeChange,
  onAfterChange,
  onBeforeFile,
  onAfterFile,
}: BiTemporalUploaderProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="p-2.5 rounded-[2px] border border-[#303438] bg-[#101214] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#D7D9D9]">
            Earlier Image (T₁)
          </span>
          <span className="text-[10px] text-[#696E71]">
            {before?.acquisitionDate ?? "2022-04-10"}
          </span>
        </div>
        <ImageUploader
          label="Baseline Image"
          value={before}
          onChange={onBeforeChange}
          onFile={onBeforeFile}
          defaultModality="optical"
          showModalityBadge={false}
        />
      </div>

      <div className="p-2.5 rounded-[2px] border border-[#303438] bg-[#101214] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#D7D9D9]">
            Later Image (T₂)
          </span>
          <span className="text-[10px] text-[#696E71]">
            {after?.acquisitionDate ?? "2024-03-14"}
          </span>
        </div>
        <ImageUploader
          label="Surveillance Image"
          value={after}
          onChange={onAfterChange}
          onFile={onAfterFile}
          defaultModality="optical"
          showModalityBadge={false}
        />
      </div>
    </div>
  );
}
