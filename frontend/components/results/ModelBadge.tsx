"use client";

import { cn } from "@/lib/utils";
import type { ModelId } from "@/lib/types";

const MODEL_META: Record<ModelId, { label: string }> = {
  vqa: { label: "Visual QA" },
  captioning: { label: "Captioning" },
  grounding: { label: "Grounding" },
  "change-detection": { label: "Change Detection" },
  "optical-sar-fusion": { label: "Optical-SAR" },
};

interface ModelBadgeProps {
  modelId: ModelId;
  size?: "sm" | "md";
}

export function ModelBadge({ modelId, size = "md" }: ModelBadgeProps) {
  const meta = MODEL_META[modelId] ?? { label: modelId };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border border-[#2A3945] bg-[#17222C] text-[#E8EDF0] font-medium",
        size === "sm" ? "text-[10px] px-1.5 py-0.5" : "text-xs px-2 py-0.5"
      )}
    >
      {meta.label}
    </span>
  );
}
