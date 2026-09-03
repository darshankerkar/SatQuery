"use client";

import React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface SatQueryLogoProps {
  size?: number;
  width?: number;
  height?: number;
  className?: string;
  variant?: "full" | "mark";
  priority?: boolean;
}

/**
 * SatQuery AI Official Brand Logo
 * Uses the official provided satellite intelligence brand artwork:
 * - Full horizontal lockup (emblem + SATQUERY AI + subtitle)
 * - Circular emblem mark (satellite orbiting Earth within Q badge)
 */
export function SatQueryLogo({
  size = 24,
  width,
  height,
  className,
  variant = "mark",
  priority = false,
}: SatQueryLogoProps) {
  if (variant === "full") {
    // New horizontal logo aspect ratio is 805 : 175 (~4.60 : 1)
    const logoHeight = height || (size ? size : 36);
    const logoWidth = width || Math.round(logoHeight * 4.60);

    return (
      <div className={cn("inline-flex items-center shrink-0 select-none", className)}>
        <Image
          src="/logo/satquery-ai-logo.png"
          alt="SatQuery AI - Satellite Images Observation Platform"
          width={logoWidth * 2}
          height={logoHeight * 2}
          priority={priority}
          className="w-auto object-contain"
          style={{ height: `${logoHeight}px`, maxWidth: "100%" }}
        />
      </div>
    );
  }

  // Circular emblem mark (1:1 ratio)
  const markSize = width || height || size || 24;

  return (
    <div className={cn("inline-flex items-center justify-center shrink-0 select-none", className)}>
      <Image
        src="/logo/satquery-logo-mark.png"
        alt="SatQuery AI Emblem"
        width={markSize * 2}
        height={markSize * 2}
        priority={priority}
        className="object-contain"
        style={{ width: `${markSize}px`, height: `${markSize}px` }}
      />
    </div>
  );
}

export default SatQueryLogo;
