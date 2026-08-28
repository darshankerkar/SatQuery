"use client";

import { CheckCircle2, Clock } from "lucide-react";
import type { ExecutionNode, InputMode, TaskType } from "@/lib/types";

interface ProcessingStatusPanelProps {
  inputMode: InputMode;
  taskType: TaskType | null;
  executionNodes: ExecutionNode[];
  active: boolean;
}

export function ProcessingStatusPanel({
  inputMode,
  taskType,
  executionNodes,
  active,
}: ProcessingStatusPanelProps) {
  return (
    <div className="space-y-3 text-xs font-sans">
      <div className="p-2 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-1">
        <span className="text-[9px] font-semibold text-[#696E71] uppercase tracking-wider block">
          Ingestion Modality
        </span>
        <p className="text-xs font-medium text-[#D7D9D9] capitalize">{inputMode}</p>
      </div>

      <div className="p-2 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-1">
        <span className="text-[9px] font-semibold text-[#696E71] uppercase tracking-wider block">
          Task Routing
        </span>
        <p className="text-xs font-medium text-[#A8B8A5]">
          {taskType ?? "Evaluating query intent…"}
        </p>
      </div>

      {executionNodes.length > 0 && (
        <div className="p-2 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-1.5">
          <span className="text-[9px] font-semibold text-[#696E71] uppercase tracking-wider block">
            Active Neural Nodes
          </span>
          <div className="space-y-1">
            {executionNodes.map((node) => (
              <div
                key={node.model}
                className="flex items-center justify-between text-[11px] text-[#92979A]"
              >
                <span className="capitalize">{node.model}</span>
                <span className="flex items-center gap-1 text-[10px] text-[#7E9A72]">
                  <CheckCircle2 size={10} />
                  <span>{node.durationMs}ms</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-1.5 text-[10px] text-[#696E71] pt-1">
        <Clock size={11} />
        <span>{active ? "Telemetry stream active…" : "Execution finished"}</span>
      </div>
    </div>
  );
}
