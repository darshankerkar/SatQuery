"use client";

import { ImageUploader } from "./ImageUploader";
import type { UploadedImage } from "@/lib/types";

interface OpticalSARUploaderProps {
  optical: UploadedImage | null;
  sar: UploadedImage | null;
  onOpticalChange: (img: UploadedImage | null) => void;
  onSARChange: (img: UploadedImage | null) => void;
  onOpticalFile?: (file: File | null) => void;
  onSarFile?: (file: File | null) => void;
}

export function OpticalSARUploader({
  optical,
  sar,
  onOpticalChange,
  onSARChange,
  onOpticalFile,
  onSarFile,
}: OpticalSARUploaderProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="p-2.5 rounded-[2px] border border-[#303438] bg-[#101214] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#D7D9D9]">
            Optical Stream
          </span>
          <span className="text-[10px] text-[#696E71]">Multispectral</span>
        </div>
        <ImageUploader
          label="Optical Image"
          value={optical}
          onChange={onOpticalChange}
          onFile={onOpticalFile}
          defaultModality="optical"
          showModalityBadge={false}
        />
      </div>

      <div className="p-2.5 rounded-[2px] border border-[#303438] bg-[#101214] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#D7D9D9]">
            SAR Stream
          </span>
          <span className="text-[10px] text-[#696E71]">Radar Polarimetry</span>
        </div>
        <ImageUploader
          label="SAR Image"
          value={sar}
          onChange={onSARChange}
          onFile={onSarFile}
          defaultModality="sar"
          showModalityBadge={false}
        />
      </div>
    </div>
  );
}
