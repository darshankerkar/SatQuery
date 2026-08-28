"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { PRESET_SCENES } from "@/lib/mock-data";
import type { InputMode } from "@/lib/types";

interface QueryInputProps {
  value: string;
  onChange: (value: string) => void;
  inputMode: InputMode;
  disabled?: boolean;
  className?: string;
}

const MAX_CHARS = 500;

export function QueryInput({
  value,
  onChange,
  inputMode,
  disabled = false,
  className,
}: QueryInputProps) {
  const [showExamples, setShowExamples] = useState(false);
  const relevantExamples = PRESET_SCENES.filter((s) => s.inputMode === inputMode);
  const remaining = MAX_CHARS - value.length;
  const isOverLimit = remaining < 0;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between">
        <label
          htmlFor="query-input"
          className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider"
        >
          Query
        </label>
        <button
          type="button"
          onClick={() => setShowExamples((p) => !p)}
          className="flex items-center gap-1 text-xs text-[#B7C2B5] hover:text-[#D7D9D9]"
          aria-expanded={showExamples}
        >
          <span>Example queries</span>
          <ChevronDown
            size={11}
            className={cn("transition-transform", showExamples && "rotate-180")}
          />
        </button>
      </div>

      {showExamples && (
        <div className="grid gap-1 p-1.5 rounded-[2px] bg-[#17191C] border border-[#303438]">
          {relevantExamples.map((ex, i) => (
            <button
              key={i}
              onClick={() => {
                onChange(ex.suggestedQuery);
                setShowExamples(false);
              }}
              className="text-left text-xs text-[#92979A] hover:text-[#D7D9D9] p-1.5 rounded-[2px] hover:bg-[#1D2023] transition-colors"
            >
              &ldquo;{ex.suggestedQuery}&rdquo;
            </button>
          ))}
        </div>
      )}

      <div className={cn(
        "relative rounded-[2px] border bg-[#17191C] transition-colors",
        disabled
          ? "opacity-50 cursor-not-allowed border-[#303438]"
          : isOverLimit
          ? "border-[#A66B6B] focus-within:border-[#A66B6B]"
          : "border-[#303438] focus-within:border-[#A8B8A5]"
      )}>
        <textarea
          id="query-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder={
            disabled
              ? "Upload imagery before entering a query…"
              : "Ask a question about the satellite imagery in natural language…"
          }
          rows={3}
          maxLength={MAX_CHARS + 50}
          className={cn(
            "w-full bg-transparent text-xs text-[#D7D9D9] placeholder:text-[#696E71]",
            "resize-none p-2.5 pb-7 outline-none leading-relaxed",
            disabled && "cursor-not-allowed"
          )}
          aria-label="Analysis query"
        />

        <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-2.5 py-1 border-t border-[#303438] bg-[#1D2023] text-[10px]">
          <span className={cn(isOverLimit ? "text-[#A66B6B]" : "text-[#696E71]")}>
            {value.length}/{MAX_CHARS}
          </span>
          {value.length > 0 && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="text-[#92979A] hover:text-[#D7D9D9]"
              aria-label="Clear query"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
