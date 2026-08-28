"use client";

import { useEffect, useState } from "react";
import { SatelliteLoader } from "@/components/ui/SatelliteLoader";

export function SystemInitLoader({ children }: { children: React.ReactNode }) {
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    // Brief realistic telemetry boot calibration
    const timer = setTimeout(() => {
      setInitializing(false);
    }, 700);

    return () => clearTimeout(timer);
  }, []);

  if (initializing) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#101214] select-none">
        <div className="space-y-3 text-center">
          <SatelliteLoader
            label="SatQuery Earth Observation Console"
            sublabel="INITIALIZING TELEMETRY · EPSG:4326 · READY"
            size="lg"
          />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
