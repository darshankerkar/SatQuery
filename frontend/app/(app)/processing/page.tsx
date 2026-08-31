"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AgentTimeline } from "@/components/processing/AgentTimeline";
import { ProcessingStatusPanel } from "@/components/processing/ProcessingStatusPanel";
import { PROCESSING_STEPS, MOCK_RESULTS } from "@/lib/mock-data";
import type { InputMode, ProcessingStep, TaskType } from "@/lib/types";
import { Satellite } from "lucide-react";
import { mapBackendToAnalysisResult } from "@/lib/api";
import type { BackendAnalysisResult } from "@/lib/api";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000";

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
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const apiCalledRef = useRef(false);

  useEffect(() => {
    let idx = 0;
    let resultId = mockResult.id;
    let useRealApi = false;

    // ── Check if real files are available in sessionStorage ──
    const primaryB64 = sessionStorage.getItem("satquery_primary_b64");
    const context = (() => {
      try {
        const raw = sessionStorage.getItem("satquery_analysis_context");
        return raw ? JSON.parse(raw) : null;
      } catch { return null; }
    })();

    if (primaryB64 && context?.query && !apiCalledRef.current) {
      useRealApi = true;
      apiCalledRef.current = true;

      // Fire the real API call immediately in the background
      (async () => {
        try {
          const primaryMime = sessionStorage.getItem("satquery_primary_mime") || "image/jpeg";
          const secondaryB64 = sessionStorage.getItem("satquery_secondary_b64");
          const secondaryMime = sessionStorage.getItem("satquery_secondary_mime") || "image/jpeg";

          // Convert base64 back to Blob for FormData
          const b64ToBlob = (b64: string, mime: string) => {
            const bytes = atob(b64);
            const arr = new Uint8Array(bytes.length);
            for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
            return new Blob([arr], { type: mime });
          };

          const form = new FormData();
          form.append("query", context.query);
          form.append("input_mode", context.inputMode ?? inputMode);
          form.append("image_primary", b64ToBlob(primaryB64, primaryMime), "primary.jpg");
          if (secondaryB64) {
            form.append("image_secondary", b64ToBlob(secondaryB64, secondaryMime), "secondary.jpg");
          }

          const res = await fetch(`${BACKEND_URL}/api/analyze`, {
            method: "POST",
            body: form,
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({ detail: "Unknown error" }));
            throw new Error((errData as { detail?: string }).detail ?? `HTTP ${res.status}`);
          }

          const data = (await res.json()) as BackendAnalysisResult;

          // Map to frontend AnalysisResult and store in sessionStorage
          const mapped = mapBackendToAnalysisResult(
            data,
            context.primaryPreviewUrl,
            context.secondaryPreviewUrl
          );
          sessionStorage.setItem("satquery_last_result", JSON.stringify(mapped));
          resultId = mapped.id;

          // Clean up raw image data from session storage
          sessionStorage.removeItem("satquery_primary_b64");
          sessionStorage.removeItem("satquery_secondary_b64");
          sessionStorage.removeItem("satquery_primary_mime");
          sessionStorage.removeItem("satquery_secondary_mime");
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Analysis failed";
          setError(msg);
        }
      })();
    }

    // ── Animate the processing timeline while API runs ───────
    const advance = () => {
      if (idx >= PROCESSING_STEPS.length) {
        setTimeout(() => {
          if (error) return; // Don't redirect on error
          router.push(`/results?id=${resultId}`);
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

      // When using real API, extend some steps for realistic pacing
      const duration = useRealApi && idx >= 2
        ? PROCESSING_STEPS[idx].durationMs * 1.5
        : PROCESSING_STEPS[idx].durationMs;

      timerRef.current = setTimeout(() => {
        setSteps((prev) =>
          prev.map((s, i) => ({
            ...s,
            status: i <= idx ? "done" : "pending",
          }))
        );
        idx++;
        advance();
      }, duration);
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

      {/* Error Banner */}
      {error && (
        <div className="px-4 py-2 bg-[#2A1A1A] border-b border-[#A66B6B]/40 text-xs text-[#C96D5D] font-mono">
          ⚠ Analysis error: {error} — Falling back to demonstration mode.
        </div>
      )}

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
