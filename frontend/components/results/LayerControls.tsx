"use client";

import { cn } from "@/lib/utils";
import type { EvidenceLayer, EvidenceLayerType } from "@/lib/types";

interface LayerControlsProps {
  layers: EvidenceLayer[];
  visibleLayers: Set<EvidenceLayerType>;
  onToggle: (id: EvidenceLayerType) => void;
}

const LAYER_COLORS: Record<EvidenceLayerType, { border: string; text: string }> = {
  original: { border: "border-[#92979A]", text: "text-[#D7D9D9]" },
  "false-color-nir": { border: "border-[#7E9A72]", text: "text-[#7E9A72]" },
  "change-map": { border: "border-[#C96D5D]", text: "text-[#C96D5D]" },
  mask: { border: "border-[#6C9A8B]", text: "text-[#6C9A8B]" },
  "bounding-boxes": { border: "border-[#D4A84F]", text: "text-[#D4A84F]" },
  labels: { border: "border-[#D7D9D9]", text: "text-[#D7D9D9]" },
  "grid-overlay": { border: "border-[#696E71]", text: "text-[#92979A]" },
};

export function LayerControls({ layers, visibleLayers, onToggle }: LayerControlsProps) {
  return (
    <div className="space-y-2">
      <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block border-b border-[#303438] pb-1">
        Layers
      </span>

      <div className="space-y-1">
        {layers.map((layer) => {
          const isVisible = visibleLayers.has(layer.id);
          const color = LAYER_COLORS[layer.id] ?? { border: "border-[#696E71]", text: "text-[#92979A]" };

          return (
            <label
              key={layer.id}
              className={cn(
                "flex items-center gap-2 px-2 py-1.5 rounded-[2px] cursor-pointer text-xs transition-colors",
                layer.available
                  ? isVisible
                    ? "bg-[#1D2023] text-[#D7D9D9]"
                    : "text-[#92979A] hover:text-[#D7D9D9] hover:bg-[#1D2023]"
                  : "opacity-40 cursor-not-allowed"
              )}
            >
              <input
                type="checkbox"
                checked={isVisible}
                disabled={!layer.available}
                onChange={() => layer.available && onToggle(layer.id)}
                className="w-3.5 h-3.5 rounded-[2px] bg-[#101214] border-[#303438] text-[#A8B8A5] focus:ring-0 focus:ring-offset-0 cursor-pointer"
              />
              <span className={cn("text-xs truncate", isVisible ? color.text : "text-[#92979A]")}>
                {layer.label}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
