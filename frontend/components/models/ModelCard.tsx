"use client";

import type { ModelInfo } from "@/lib/types";

interface ModelCardProps {
  model: ModelInfo;
}

export function ModelCard({ model }: ModelCardProps) {
  return (
    <div className="rounded-[2px] border border-[#303438] bg-[#17191C] p-3 space-y-2.5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[10px] px-1.5 py-0.2 rounded-[2px] bg-[#1D2023] text-[#A8B8A5] border border-[#303438] font-medium uppercase">
              {model.code}
            </span>
            <h3 className="text-xs font-semibold text-[#D7D9D9]">{model.name}</h3>
          </div>
          <p className="text-xs text-[#92979A] leading-relaxed">{model.purpose}</p>
        </div>

        <span className="text-[10px] text-[#7E9A72] bg-[#1D2023] px-1.5 py-0.5 rounded-[2px] border border-[#303438] font-medium flex-shrink-0">
          Operational
        </span>
      </div>

      {/* Specifications Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2 rounded-[2px] bg-[#1D2023] border border-[#303438] text-[11px]">
        <div>
          <span className="text-[#696E71] text-[9px] uppercase tracking-wider block">Architecture</span>
          <span className="text-[#D7D9D9] truncate block">{model.architecture.split("+")[0].trim()}</span>
        </div>
        <div>
          <span className="text-[#696E71] text-[9px] uppercase tracking-wider block">Parameters</span>
          <span className="text-[#D7D9D9] block">{model.parameters}</span>
        </div>
        <div>
          <span className="text-[#696E71] text-[9px] uppercase tracking-wider block">Latency</span>
          <span className="text-[#D7D9D9] block">{model.latencyMs}ms</span>
        </div>
        <div>
          <span className="text-[#696E71] text-[9px] uppercase tracking-wider block">Primary Metric</span>
          <span className="text-[#7E9A72] font-medium block">{model.benchmarks[0].name} ({model.benchmarks[0].score})</span>
        </div>
      </div>

      {/* Input / Output Formats */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#696E71] pt-1 border-t border-[#303438]">
        <div>
          <span>Input: </span>
          <span className="text-[#92979A]">{model.inputTypes.join(", ")}</span>
        </div>
        <div>
          <span>Output: </span>
          <span className="text-[#92979A]">{model.outputTypes.join(", ")}</span>
        </div>
      </div>
    </div>
  );
}
