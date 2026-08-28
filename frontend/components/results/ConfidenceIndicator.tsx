"use client";

interface ConfidenceIndicatorProps {
  value: number;
}

export function ConfidenceIndicator({ value }: ConfidenceIndicatorProps) {
  const isHigh = value >= 85;
  const isMid = value >= 70 && value < 85;

  const color = isHigh
    ? "text-[#5FAF82]"
    : isMid
    ? "text-[#D6A04D]"
    : "text-[#C96565]";

  const barColor = isHigh
    ? "bg-[#5FAF82]"
    : isMid
    ? "bg-[#D6A04D]"
    : "bg-[#C96565]";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold text-[#9AA8B2] uppercase tracking-wider">
          Confidence
        </span>
        <span className="text-xs font-semibold text-[#E8EDF0]">
          {isHigh ? "High" : isMid ? "Moderate" : "Low"}
        </span>
      </div>

      <div className="flex items-baseline gap-2">
        <span className={`text-xl font-bold tabular-nums ${color}`}>
          {value}%
        </span>
      </div>

      <div className="h-1 bg-[#17222C] rounded-full overflow-hidden border border-[#2A3945]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
