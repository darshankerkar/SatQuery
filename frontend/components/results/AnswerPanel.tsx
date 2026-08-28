"use client";

import { MessageSquare } from "lucide-react";

interface AnswerPanelProps {
  answer: string;
}

export function AnswerPanel({ answer }: AnswerPanelProps) {
  return (
    <div className="rounded-lg border border-[#2A3945] bg-[#111A22] p-4 space-y-2">
      <div className="flex items-center gap-2">
        <MessageSquare size={13} className="text-[#2FA7A0]" />
        <h3 className="text-xs font-semibold text-[#E8EDF0] uppercase tracking-wider">
          Analysis Result
        </h3>
      </div>
      <p className="text-xs text-[#E8EDF0] leading-relaxed">
        {answer}
      </p>
    </div>
  );
}
