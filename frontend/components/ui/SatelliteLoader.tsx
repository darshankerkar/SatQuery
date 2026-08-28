"use client";

import { cn } from "@/lib/utils";

interface SatelliteLoaderProps {
  label?: string;
  sublabel?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function SatelliteLoader({
  label = "Processing satellite telemetry…",
  sublabel,
  size = "md",
  className,
}: SatelliteLoaderProps) {
  const dimensions =
    size === "sm" ? "w-10 h-10" : size === "lg" ? "w-20 h-20" : "w-14 h-14";

  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 p-4 select-none", className)}>
      {/* Radar / Orbital Scanning Reticle */}
      <div className={cn("relative flex items-center justify-center", dimensions)}>
        {/* Outer Range Ring */}
        <div className="absolute inset-0 rounded-full border border-[#303438]" />

        {/* Inner Range Ring */}
        <div className="absolute inset-2 rounded-full border border-[#303438]/60 border-dashed" />

        {/* Center Target Dot */}
        <div className="w-1.5 h-1.5 rounded-full bg-[#A8B8A5] animate-ping" />
        <div className="absolute w-1 h-1 rounded-full bg-[#A8B8A5]" />

        {/* Crosshair lines */}
        <div className="absolute inset-x-0 top-1/2 h-px bg-[#303438]/80" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-[#303438]/80" />

        {/* Rotating Radar / Sensor Beam */}
        <div className="absolute inset-0 rounded-full animate-spin [animation-duration:3s]">
          <div
            className="w-1/2 h-1/2 origin-bottom-right"
            style={{
              background:
                "conic-gradient(from 0deg, rgba(168, 184, 165, 0.45) 0deg, rgba(168, 184, 165, 0) 90deg)",
            }}
          />
        </div>

        {/* Orbiting Satellite Node */}
        <div className="absolute inset-0 rounded-full animate-spin [animation-duration:5s] [animation-direction:reverse]">
          <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-[1px] bg-[#A8B8A5] border border-[#101214] shadow-sm" />
        </div>
      </div>

      {/* Technical Status Labels */}
      {(label || sublabel) && (
        <div className="text-center space-y-0.5">
          {label && (
            <p className="text-xs font-medium text-[#D7D9D9] tracking-wide">
              {label}
            </p>
          )}
          {sublabel && (
            <p className="text-[10px] text-[#696E71] font-mono uppercase tracking-wider">
              {sublabel}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
