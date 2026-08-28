"use client";

import { Check, Loader2, Circle, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProcessingStep } from "@/lib/types";

interface AgentTimelineProps {
  steps: ProcessingStep[];
  currentStepIndex: number;
}

export function AgentTimeline({ steps, currentStepIndex }: AgentTimelineProps) {
  return (
    <div className="space-y-0" role="list" aria-label="Processing steps">
      {steps.map((step, i) => {
        const isLast = i === steps.length - 1;
        return (
          <div key={step.id} role="listitem" className="flex gap-2.5">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "flex items-center justify-center w-4 h-4 rounded-[2px] border flex-shrink-0 mt-0.5 transition-colors",
                  step.status === "done"
                    ? "border-[#7E9A72] bg-[#7E9A72]/15 text-[#7E9A72]"
                    : step.status === "active"
                    ? "border-[#A8B8A5] bg-[#A8B8A5]/15 text-[#A8B8A5]"
                    : step.status === "error"
                    ? "border-[#A66B6B] bg-[#A66B6B]/15 text-[#A66B6B]"
                    : "border-[#303438] bg-[#101214] text-[#696E71]"
                )}
              >
                {step.status === "done" && <Check size={10} />}
                {step.status === "active" && <Loader2 size={10} className="animate-spin" />}
                {step.status === "error" && <AlertCircle size={10} />}
                {step.status === "pending" && <Circle size={5} />}
              </div>
              {!isLast && (
                <div
                  className={cn(
                    "w-px flex-1 my-0.5 min-h-[18px] transition-colors",
                    i < currentStepIndex ? "bg-[#7E9A72]/40" : "bg-[#303438]"
                  )}
                />
              )}
            </div>

            <div className="pb-3 min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "text-xs font-medium transition-colors",
                    step.status === "done"
                      ? "text-[#D7D9D9]"
                      : step.status === "active"
                      ? "text-[#A8B8A5]"
                      : "text-[#696E71]"
                  )}
                >
                  {step.label}
                </span>
                {step.status === "done" && (
                  <span className="text-[10px] text-[#696E71] tabular-nums font-mono">
                    {(step.durationMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>

              <p className="text-[11px] text-[#92979A] mt-0.5 leading-tight">
                {step.description}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
