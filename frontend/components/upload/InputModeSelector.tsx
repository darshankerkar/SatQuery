"use client";

import { cn } from "@/lib/utils";
import type { InputMode } from "@/lib/types";
import { Layers, GitCompare, Combine } from "lucide-react";

const MODES: { id: InputMode; label: string; description: string; icon: React.ElementType }[] = [
  {
    id: "single",
    label: "Single Image",
    description: "Optical, SAR, or multispectral",
    icon: Layers,
  },
  {
    id: "bitemporal",
    label: "Bi-temporal",
    description: "Two dates, same area",
    icon: GitCompare,
  },
  {
    id: "optical-sar",
    label: "Optical + SAR",
    description: "Cross-modal complementary",
    icon: Combine,
  },
];

interface InputModeSelectorProps {
  value: InputMode;
  onChange: (mode: InputMode) => void;
}

export function InputModeSelector({ value, onChange }: InputModeSelectorProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Input configuration">
      {MODES.map(({ id, label, description, icon: Icon }) => {
        const isActive = value === id;
        return (
          <button
            key={id}
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(id)}
            className={cn(
              "flex flex-col items-start gap-1 p-2.5 rounded-[2px] border text-left transition-colors outline-none",
              isActive
                ? "border-[#A8B8A5] bg-[#1D2023] text-[#D7D9D9]"
                : "border-[#303438] bg-[#17191C] text-[#92979A] hover:border-[#454B50] hover:text-[#D7D9D9]"
            )}
          >
            <div className="flex items-center gap-1.5">
              <Icon
                size={13}
                className={cn(isActive ? "text-[#A8B8A5]" : "text-[#696E71]")}
              />
              <span className={cn("text-xs font-medium", isActive ? "text-[#D7D9D9]" : "")}>
                {label}
              </span>
            </div>
            <p className="text-[11px] text-[#696E71] leading-tight">{description}</p>
          </button>
        );
      })}
    </div>
  );
}
