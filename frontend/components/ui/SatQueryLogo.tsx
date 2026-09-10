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
 * Uses the Logo.png from /public/logo/Logo.png (or /logo.png)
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
    const logoHeight = height || (size ? size : 36);
    const logoWidth = width || Math.round(logoHeight * 4.60);

    return (
      <div className={cn("inline-flex items-center shrink-0 select-none", className)}>
        <Image
          src="/logo/Logo.png"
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

  // Circular emblem mark / logo
  const markSize = width || height || size || 24;

  return (
    <div className={cn("inline-flex items-center justify-center shrink-0 select-none", className)}>
      <Image
        src="/logo/Logo.png"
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
