"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AgentTimeline } from "@/components/processing/AgentTimeline";
import { ProcessingStatusPanel } from "@/components/processing/ProcessingStatusPanel";
import { PROCESSING_STEPS, MOCK_RESULTS } from "@/lib/mock-data";
import type { InputMode, ProcessingStep, TaskType } from "@/lib/types";
import { SatQueryLogo } from "@/components/ui/SatQueryLogo";
import { mapBackendToAnalysisResult } from "@/lib/api";
import type { BackendAnalysisResult } from "@/lib/api";
import { getItemIDB } from "@/lib/idb";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000";

function ProcessingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inputMode = (searchParams.get("mode") as InputMode) || "single";

  const mockResult =
    MOCK_RESULTS.find((r) => r.inputMode === inputMode) ?? MOCK_RESULTS[0];

  const [steps, setSteps] = useState<ProcessingStep[]>(
    PROCESSING_STEPS.map((s) => ({ ...s, status: "pending" as const }))
  );
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [taskType, setTaskType] = useState<TaskType | null>(null);
  const [showExecution, setShowExecution] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queryLabel] = useState<string | null>(() => {

    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem("satquery_analysis_context");
        return raw ? (JSON.parse(raw)?.query ?? null) : null;
      } catch {
        return null;
      }
    }
    return null;
  });

  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    let finalResultId = "last";

    // ── Timeline animation ticker ───────────────────────────
    const ticker = setInterval(() => {
      setSteps((prev) => {
        const nextIdx = prev.findIndex((s) => s.status === "pending" || s.status === "active");
        if (nextIdx === -1) return prev;
        setCurrentIndex(nextIdx);
        if (nextIdx === 2) setTaskType((p) => p ?? mockResult.taskType);
        if (nextIdx === 3) setShowExecution(true);
        return prev.map((s, i) => ({
          ...s,
          status: i < nextIdx ? "done" : i === nextIdx ? "active" : "pending",
        }));
      });
    }, 450);

    const completeAndNavigate = (resId: string) => {
      clearInterval(ticker);
      setSteps((prev) => prev.map((s) => ({ ...s, status: "done" })));
      setCurrentIndex(PROCESSING_STEPS.length);
      setNavigating(true);
      const targetUrl = `/results?id=${resId}`;
      try {
        router.push(targetUrl);
      } catch (e) {
        console.warn("router.push failed, using location.href:", e);
      }
      // Safety fallback: if Next.js router transition stalls, navigate directly
      setTimeout(() => {
        if (typeof window !== "undefined" && window.location.pathname.includes("/processing")) {
          window.location.href = targetUrl;
        }
      }, 500);
    };

    // ── Live Backend Orchestration ──────────────────────────
    (async () => {
      try {
        const contextRaw = typeof window !== "undefined" ? sessionStorage.getItem("satquery_analysis_context") : null;
        const ctx: { query?: string; inputMode?: string } | null = contextRaw
          ? JSON.parse(contextRaw)
          : null;

        const primaryB64 =
          (await getItemIDB("satquery_primary_b64")) ||
          sessionStorage.getItem("satquery_primary_b64");

        if (!primaryB64 || !ctx?.query) {
          // If we already have a previous analysis result cached, navigate directly to it
          if (sessionStorage.getItem("satquery_last_result")) {
            completeAndNavigate("last");
            return;
          }
          throw new Error("No imagery or query found in session. Please return to the Analysis Console and upload an image.");
        }

        const primaryMime =
          (await getItemIDB("satquery_primary_mime")) ||
          sessionStorage.getItem("satquery_primary_mime") ||
          "image/jpeg";
        const secondaryB64 =
          (await getItemIDB("satquery_secondary_b64")) ||
          sessionStorage.getItem("satquery_secondary_b64");
        const secondaryMime =
          (await getItemIDB("satquery_secondary_mime")) ||
          sessionStorage.getItem("satquery_secondary_mime") ||
          "image/jpeg";

        const b64ToBlob = (b64: string, mime: string): Blob => {
          const bytes = atob(b64);
          const arr = new Uint8Array(bytes.length);
          for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
          return new Blob([arr], { type: mime });
        };

        const form = new FormData();
        form.append("query", ctx.query!);
        form.append("input_mode", ctx.inputMode ?? inputMode);
        form.append(
          "image_primary",
          b64ToBlob(primaryB64, primaryMime),
          "primary.jpg"
        );
        if (secondaryB64) {
          form.append(
            "image_secondary",
            b64ToBlob(secondaryB64, secondaryMime),
            "secondary.jpg"
          );
        }

        const token = (await import("@/lib/api")).getStoredToken();
        const headers: Record<string, string> = {};
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }

        const res = await fetch(`${BACKEND_URL}/api/analyze`, {
          method: "POST",
          headers,
          body: form,
        });

        if (!res.ok) {
          const errData = await res
            .json()
            .catch(() => ({ detail: "Analysis failed" }));
          throw new Error(
            (errData as { detail?: string }).detail ?? `HTTP ${res.status}`
          );
        }

        const data = (await res.json()) as BackendAnalysisResult;

        if (data.task && data.task !== "invalid") {
          setTaskType(data.task as TaskType);
        }

        const primaryDataUrl =
          (await getItemIDB("satquery_primary_dataurl")) ||
          sessionStorage.getItem("satquery_primary_dataurl") ||
          undefined;
        const secondaryDataUrl =
          (await getItemIDB("satquery_secondary_dataurl")) ||
          sessionStorage.getItem("satquery_secondary_dataurl") ||
          undefined;

        const mapped = mapBackendToAnalysisResult(
          data,
          primaryDataUrl,
          secondaryDataUrl
        );

        // Strip image data URLs before storing — they're in IndexedDB
        const {
          imagePrimary,
          imageBefore,
          imageAfter,
          imageOptical,
          imageSAR,
          ...mappedLean
        } = mapped;
        void imagePrimary;
        void imageBefore;
        void imageAfter;
        void imageOptical;
        void imageSAR;
        sessionStorage.setItem(
          "satquery_last_result",
          JSON.stringify(mappedLean)
        );
        finalResultId = mapped.id;
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("satquery_history_updated"));
        }

        completeAndNavigate(finalResultId);
      } catch (err) {
        clearInterval(ticker);
        const msg = err instanceof Error ? err.message : "Analysis failed";
        setError(msg);
      }
    })();

    return () => {
      isCancelled = true;
      clearInterval(ticker);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const progress = steps.filter((s) => s.status === "done").length;
  const totalSteps = steps.length;

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#101214]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 h-11 border-b border-[#303438] bg-[#17191C] shrink-0 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#1D2023] border border-[#303438] text-[#A8B8A5] shrink-0">
            <SatQueryLogo variant="mark" size={16} />
          </div>
          <span className="font-semibold uppercase tracking-wider text-[#D7D9D9] shrink-0">
            Gemini Vision · Groq NLP
          </span>
          {queryLabel && (
            <span className="text-[11px] text-[#696E71] font-mono truncate ml-1">
              &ldquo;{queryLabel}&rdquo;
            </span>
          )}
        </div>

        {/* Progress Bar */}
        <div className="flex items-center gap-2 shrink-0">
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
        <div className="px-4 py-2 bg-[#2A1A1A] border-b border-[#A66B6B]/40 text-xs text-[#C96D5D] font-mono flex items-center justify-between">
          <span>⚠ Analysis notice: {error}</span>
          <button
            onClick={() => router.push(`/analysis?mode=${inputMode}`)}
            className="px-2.5 py-1 bg-[#A66B6B]/20 hover:bg-[#A66B6B]/30 border border-[#A66B6B]/40 text-[#D7D9D9] rounded-[2px] text-[11px]"
          >
            Return to Console
          </button>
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
