"use client";

import { useEffect, useState } from "react";
import { getModels } from "@/lib/api";
import type { ModelInfo } from "@/lib/types";
import { ModelCard } from "@/components/models/ModelCard";
import { SystemArchitecture } from "@/components/models/SystemArchitecture";
import { SatelliteLoader } from "@/components/ui/SatelliteLoader";

export default function ModelsPage() {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getModels().then((data) => {
      setModels(data);
      setLoading(false);
    });
  }, []);

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#101214]">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between px-4 h-11 border-b border-[#303438] bg-[#17191C] flex-shrink-0 text-xs">
        <span className="font-semibold uppercase tracking-wider text-[#D7D9D9]">
          Models &amp; System Architecture
        </span>
        <span className="text-[11px] text-[#696E71]">
          4 Specialized Remote Sensing Models
        </span>
      </div>

      {/* Main Grid */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-4 items-start">
          {/* Models Column */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block">
              Specialist Remote Sensing Models
            </span>

            {loading ? (
              <div className="flex items-center justify-center py-20">
                <SatelliteLoader
                  label="Loading neural engine registry…"
                  sublabel="FETCHING SPECIALIST WEIGHTS"
                  size="md"
                />
              </div>
            ) : (
              <div className="space-y-2">
                {models.map((m) => (
                  <ModelCard key={m.id} model={m} />
                ))}
              </div>
            )}
          </div>

          {/* Architecture Pipeline Column */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block">
              Pipeline Flow
            </span>
            <div className="p-2.5 rounded-[2px] border border-[#303438] bg-[#17191C]">
              <SystemArchitecture />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
