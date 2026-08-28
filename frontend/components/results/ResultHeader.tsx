"use client";

import { cn } from "@/lib/utils";
import type { AnalysisResult } from "@/lib/types";

interface ResultHeaderProps {
  result: AnalysisResult;
}

export function ResultHeader({ result }: ResultHeaderProps) {
  return (
    <div className="flex items-center justify-between px-4 h-11 border-b border-[#303438] bg-[#17191C] text-xs">
      <div className="flex items-center gap-3">
        <span className="font-semibold uppercase tracking-wider text-[#D7D9D9]">
          SatQuery
        </span>
        <span className="text-[#696E71]">/</span>
        <span className="text-[#92979A]">Analysis {result.id.replace("result-", "")}</span>
        <span className="text-[#696E71]">/</span>
        <span className="text-[#A8B8A5] uppercase text-[11px]">{result.taskType}</span>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#7E9A72]" />
          <span className="text-[#92979A]">Ready</span>
        </div>
      </div>
    </div>
  );
}
