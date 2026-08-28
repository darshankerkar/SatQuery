"use client";

import { ArrowDown } from "lucide-react";

const PIPELINE_NODES = [
  { step: "01", label: "Query & Satellite Ingestion", desc: "Text prompt + Optical / SAR GeoTIFF raster" },
  { step: "02", label: "Ephemeris & CRS Calibration", desc: "EPSG:4326 reprojection and radiometric match" },
  { step: "03", label: "Agent Task Classification", desc: "Routes query to specialist neural backbone" },
  { step: "04", label: "Neural Model Inference", desc: "Parallel GPU execution over target AOI" },
  { step: "05", label: "Vector Evidence Synthesis", desc: "Generates bounding polygons & change difference masks" },
  { step: "06", label: "Analysis Summary & Layers", desc: "Natural-language answer with interactive GIS overlays" },
];

export function SystemArchitecture() {
  return (
    <div className="space-y-1.5" aria-label="System architecture pipeline">
      {PIPELINE_NODES.map((node, i) => (
        <div key={node.step} className="flex flex-col items-center">
          <div className="p-2 rounded-[2px] border border-[#303438] bg-[#1D2023] w-full flex items-start gap-2.5">
            <span className="text-[10px] font-mono text-[#A8B8A5] bg-[#17191C] px-1 py-0.5 rounded-[2px] border border-[#303438] flex-shrink-0">
              {node.step}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#D7D9D9]">
                {node.label}
              </p>
              <p className="text-[10px] text-[#696E71] leading-tight">{node.desc}</p>
            </div>
          </div>
          {i < PIPELINE_NODES.length - 1 && (
            <ArrowDown size={11} className="text-[#303438] my-0.5" />
          )}
        </div>
      ))}
    </div>
  );
}
