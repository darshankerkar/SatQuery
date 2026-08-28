"use client";

import { Check } from "lucide-react";
import type { TraceStep } from "@/lib/types";

interface ExecutionTraceProps {
  steps: TraceStep[];
}

export function ExecutionTrace({ steps }: ExecutionTraceProps) {
  const totalMs = steps.reduce((sum, s) => sum + s.durationMs, 0);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between border-b border-[#2A3945] pb-1.5">
        <span className="text-[10px] font-semibold text-[#9AA8B2] uppercase tracking-wider">
          Execution Trace
        </span>
        <span className="text-[10px] text-[#65747F] tabular-nums">
          {(totalMs / 1000).toFixed(1)}s total
        </span>
      </div>

      <div className="space-y-1">
        {steps.map((step) => (
          <div
            key={step.id}
            className="flex items-center justify-between py-1 text-xs"
          >
            <div className="flex items-center gap-1.5 text-[#E8EDF0]">
              <Check size={11} className="text-[#5FAF82] flex-shrink-0" />
              <span className="truncate">{step.label}</span>
            </div>
            <span className="text-[10px] text-[#65747F] tabular-nums pl-2">
              {(step.durationMs / 1000).toFixed(1)}s
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
