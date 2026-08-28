"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AgentTimeline } from "@/components/processing/AgentTimeline";
import { ProcessingStatusPanel } from "@/components/processing/ProcessingStatusPanel";
import { PROCESSING_STEPS, MOCK_RESULTS } from "@/lib/mock-data";
import type { InputMode, ProcessingStep, TaskType } from "@/lib/types";
import { Satellite } from "lucide-react";

function ProcessingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inputMode = (searchParams.get("mode") as InputMode) || "bitemporal";

  const mockResult = MOCK_RESULTS.find((r) => r.inputMode === inputMode) ?? MOCK_RESULTS[0];

  const [steps, setSteps] = useState<ProcessingStep[]>(
    PROCESSING_STEPS.map((s) => ({ ...s, status: "pending" as const }))
  );
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [taskType, setTaskType] = useState<TaskType | null>(null);
  const [showExecution, setShowExecution] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    let idx = 0;

    const advance = () => {
      if (idx >= PROCESSING_STEPS.length) {
        setTimeout(() => {
          router.push(`/results?id=${mockResult.id}`);
        }, 400);
        return;
      }

      setCurrentIndex(idx);
      setSteps((prev) =>
        prev.map((s, i) => ({
          ...s,
          status: i < idx ? "done" : i === idx ? "active" : "pending",
        }))
      );

      if (idx === 2) setTimeout(() => setTaskType(mockResult.taskType), 300);
      if (idx === 3) setTimeout(() => setShowExecution(true), 250);

      timerRef.current = setTimeout(() => {
        setSteps((prev) =>
          prev.map((s, i) => ({
            ...s,
            status: i <= idx ? "done" : "pending",
          }))
        );
        idx++;
        advance();
      }, PROCESSING_STEPS[idx].durationMs);
    };

    timerRef.current = setTimeout(advance, 200);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const progress = steps.filter((s) => s.status === "done").length;
  const totalSteps = steps.length;

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#101214]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 h-11 border-b border-[#303438] bg-[#17191C] flex-shrink-0 text-xs">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#1D2023] border border-[#303438] text-[#A8B8A5]">
            <Satellite size={13} />
          </div>
          <span className="font-semibold uppercase tracking-wider text-[#D7D9D9]">
            Analysis Pipeline Execution
          </span>
        </div>

        {/* Progress Bar */}
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-28 bg-[#101214] rounded-[2px] overflow-hidden border border-[#303438]">
            <div
              className="h-full bg-[#A8B8A5] transition-all duration-300"
              style={{ width: `${(progress / totalSteps) * 100}%` }}
            />
          </div>
          <span className="text-[11px] text-[#92979A] tabular-nums font-mono">
            {Math.round((progress / totalSteps) * 100)}%
          </span>
        </div>
      </div>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4">
          <div className="p-3 rounded-[2px] border border-[#303438] bg-[#17191C] space-y-3">
            <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block border-b border-[#303438] pb-1">
              Execution Timeline
            </span>
            <AgentTimeline steps={steps} currentStepIndex={currentIndex} />
          </div>

          <div className="p-3 rounded-[2px] border border-[#303438] bg-[#17191C] space-y-3 h-fit">
            <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block border-b border-[#303438] pb-1">
              Telemetry Status
            </span>
            <ProcessingStatusPanel
              inputMode={inputMode}
              taskType={taskType}
              executionNodes={showExecution ? mockResult.executionNodes : []}
              active={progress < totalSteps}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProcessingPage() {
  return (
    <Suspense>
      <ProcessingInner />
    </Suspense>
  );
}
