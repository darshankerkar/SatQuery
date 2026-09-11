"use client";

import { useRef } from "react";
import {
  X,
  Printer,
  Download,
  FileText,
  ShieldAlert,
  Globe,
  Satellite,
  Clock,
  Layers,
  CheckCircle2,
  Share2,
} from "lucide-react";
import type { IntelligenceReport } from "@/lib/reports-store";

interface IntelligenceReportModalProps {
  report: IntelligenceReport | null;
  isOpen: boolean;
  onClose: () => void;
}

export function IntelligenceReportModal({
  report,
  isOpen,
  onClose,
}: IntelligenceReportModalProps) {
  const printRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !report) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadMarkdown = () => {
    const md = `# SATQUERY AI — SATELLITE INTELLIGENCE REPORT
**Classification:** ${report.classification}
**Report ID:** ${report.id}
**Analysis Reference:** ${report.analysisId}
**Date / Time:** ${new Date(report.timestamp).toUTCString()}
**Location:** ${report.location}
**Sensor / Platform:** ${report.sensor} (${report.platform})
**Resolution:** ${report.groundResolution}

---

## Operational Query
> "${report.query}"

## Executive Summary
${report.executiveSummary}

## Quantitative Intelligence
- **Specialist Models Executed:** ${report.specialistModels.join(", ")}
- **Model Confidence:** ${report.confidence}%
- **Processing Time:** ${(report.processingDurationMs / 1000).toFixed(2)}s
${report.changeStatistics ? `- **Changed Surface Area:** ${report.changeStatistics.changedAreaKm2} km² (+${report.changeStatistics.percentageShift}% variance)` : ""}
${report.changeStatistics ? `- **Detected Change Clusters:** ${report.changeStatistics.clusters}` : ""}

## AI Tactical Observations
${report.observations.map((o) => `- ${o}`).join("\n")}

---
*Generated autonomously by SatQuery AI Remote Sensing Platform.*
`;

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `satquery_intelligence_report_${report.id}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadJSON = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `satquery_intelligence_report_${report.id}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto font-sans">
      <div className="relative w-full max-w-4xl bg-[#101214] border border-[#303438] rounded-md shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#303438] bg-[#17191C] shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="flex items-center justify-center w-7 h-7 rounded-xs bg-[#A8B8A5]/20 text-[#A8B8A5] border border-[#A8B8A5]/40">
              <FileText size={15} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-[#EDEDED]">
                  {report.id}
                </span>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-xs bg-[#ef4444]/20 text-[#ef4444] border border-[#ef4444]/40 uppercase font-bold">
                  {report.classification}
                </span>
              </div>
              <p className="text-[11px] text-[#92979A] truncate max-w-md">
                {report.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs bg-[#1D2023] hover:bg-[#252A30] border border-[#303438] text-xs text-[#D7D9D9] transition-colors cursor-pointer"
              title="Print or Save as PDF"
            >
              <Printer size={13} className="text-[#A8B8A5]" />
              <span className="hidden sm:inline">Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs bg-[#1D2023] hover:bg-[#252A30] border border-[#303438] text-xs text-[#D7D9D9] transition-colors cursor-pointer"
              title="Download as Markdown"
            >
              <Download size={13} className="text-[#38bdf8]" />
              <span className="hidden sm:inline">Markdown</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJSON}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs bg-[#1D2023] hover:bg-[#252A30] border border-[#303438] text-xs text-[#D7D9D9] transition-colors cursor-pointer"
              title="Download raw JSON"
            >
              <Download size={13} className="text-[#A8B8A5]" />
              <span className="hidden sm:inline">JSON</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#888E94] hover:text-[#EDEDED] hover:bg-[#252A30] rounded-xs transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Report Document Body */}
        <div ref={printRef} className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6 text-[#D7D9D9] bg-[#101214] print:p-0 print:bg-white print:text-black">
          
          {/* Document Masthead */}
          <div className="border-b-2 border-[#303438] pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono tracking-widest text-[#A8B8A5] font-bold uppercase">
                  SATQUERY AI · GEOSPATIAL INTELLIGENCE PLATFORM
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#EDEDED] print:text-black">
                SATELLITE INTELLIGENCE DOSSIER
              </h1>
              <p className="text-xs text-[#92979A] font-mono">
                MISSION ID: {report.analysisId} · EPHEMERIS DATUM WGS84
              </p>
            </div>

            <div className="p-3 rounded-xs bg-[#17191C] border border-[#303438] space-y-1 text-right text-xs font-mono self-start sm:self-auto">
              <div className="text-[10px] text-[#696E71] uppercase">Classification Level</div>
              <div className="text-xs font-bold text-[#ef4444]">{report.classification}</div>
              <div className="text-[10px] text-[#92979A]">
                {new Date(report.timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </div>
            </div>
          </div>

          {/* Mission Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xs bg-[#17191C] border border-[#303438] space-y-1">
              <span className="text-[10px] font-mono text-[#696E71] uppercase block">Location / AOI</span>
              <div className="text-xs font-semibold text-[#EDEDED] truncate">{report.location}</div>
              {report.coordinates && (
                <div className="text-[10px] font-mono text-[#A8B8A5]">
                  {report.coordinates.lat.toFixed(3)}°N, {report.coordinates.lng.toFixed(3)}°E
                </div>
              )}
            </div>

            <div className="p-3 rounded-xs bg-[#17191C] border border-[#303438] space-y-1">
              <span className="text-[10px] font-mono text-[#696E71] uppercase block">Sensor & Platform</span>
              <div className="text-xs font-semibold text-[#EDEDED] truncate">{report.sensor}</div>
              <div className="text-[10px] font-mono text-[#92979A]">{report.platform}</div>
            </div>

            <div className="p-3 rounded-xs bg-[#17191C] border border-[#303438] space-y-1">
              <span className="text-[10px] font-mono text-[#696E71] uppercase block">Spatial Resolution</span>
              <div className="text-xs font-semibold text-[#06b6d4]">{report.groundResolution}</div>
              <div className="text-[10px] font-mono text-[#92979A]">Calibrated GSD</div>
            </div>

            <div className="p-3 rounded-xs bg-[#17191C] border border-[#303438] space-y-1">
              <span className="text-[10px] font-mono text-[#696E71] uppercase block">Certainty / Latency</span>
              <div className="text-xs font-semibold text-[#7E9A72]">{report.confidence}% Certainty</div>
              <div className="text-[10px] font-mono text-[#92979A]">{(report.processingDurationMs / 1000).toFixed(2)}s runtime</div>
            </div>
          </div>

          {/* Operational Query Section */}
          <div className="p-3.5 rounded-xs bg-[#17191C] border border-[#303438] space-y-1">
            <span className="text-[10px] font-mono text-[#696E71] uppercase tracking-wider block">
              Operational Query &amp; Scope
            </span>
            <p className="text-xs sm:text-sm font-medium text-[#EDEDED] italic">
              &ldquo;{report.query}&rdquo;
            </p>
          </div>

          {/* Executive Summary */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#A8B8A5] flex items-center gap-1.5">
              <CheckCircle2 size={13} />
              Executive Intelligence Summary
            </h3>
            <div className="p-4 rounded-xs bg-[#17191C] border border-[#303438]">
              <p className="text-xs sm:text-sm text-[#D7D9D9] leading-relaxed">
                {report.executiveSummary}
              </p>
            </div>
          </div>

          {/* Visual Imagery Evidence (Before/After side by side if bi-temporal, or primary raster) */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#A8B8A5] flex items-center gap-1.5">
              <Satellite size={13} />
              Geospatial Visual Evidence
            </h3>

            {report.imageBefore && report.imageAfter ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-2 rounded-xs bg-[#17191C] border border-[#303438] space-y-1.5">
                  <span className="text-[10px] font-mono text-[#A8B8A5] uppercase block font-semibold">
                    Epoch T1 (Baseline Reference)
                  </span>
                  <div className="h-48 rounded-xs overflow-hidden bg-black flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={report.imageBefore}
                      alt="T1 Before"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="p-2 rounded-xs bg-[#17191C] border border-[#303438] space-y-1.5">
                  <span className="text-[10px] font-mono text-[#38bdf8] uppercase block font-semibold">
                    Epoch T2 (Current Pass)
                  </span>
                  <div className="h-48 rounded-xs overflow-hidden bg-black flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={report.imageAfter}
                      alt="T2 After"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            ) : report.imagePrimary ? (
              <div className="p-2 rounded-xs bg-[#17191C] border border-[#303438] space-y-1.5">
                <span className="text-[10px] font-mono text-[#A8B8A5] uppercase block font-semibold">
                  Primary Remote Sensing Ortho-Raster
                </span>
                <div className="h-60 rounded-xs overflow-hidden bg-black flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={report.imagePrimary}
                    alt="Primary Raster"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            ) : null}
          </div>

          {/* Change Statistics & Land Cover Table if available */}
          {(report.changeStatistics || (report.landCoverClasses && report.landCoverClasses.length > 0)) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {report.changeStatistics && (
                <div className="p-3.5 rounded-xs bg-[#17191C] border border-[#303438] space-y-2">
                  <span className="text-[10px] font-mono text-[#696E71] uppercase tracking-wider block font-semibold">
                    Bi-Temporal Change Statistics
                  </span>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#92979A]">Changed Surface Area:</span>
                      <span className="font-mono text-[#C96D5D] font-bold">{report.changeStatistics.changedAreaKm2} km²</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#92979A]">Surface Density Shift:</span>
                      <span className="font-mono text-[#D4A84F] font-bold">+{report.changeStatistics.percentageShift}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#92979A]">Detected Difference Clusters:</span>
                      <span className="font-mono text-[#EDEDED] font-bold">{report.changeStatistics.clusters}</span>
                    </div>
                  </div>
                </div>
              )}

              {report.landCoverClasses && report.landCoverClasses.length > 0 && (
                <div className="p-3.5 rounded-xs bg-[#17191C] border border-[#303438] space-y-2">
                  <span className="text-[10px] font-mono text-[#696E71] uppercase tracking-wider block font-semibold">
                    Land Cover &amp; Spectral Taxonomy
                  </span>
                  <div className="space-y-1">
                    {report.landCoverClasses.map((cls, i) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cls.color }} />
                          <span className="text-[#D7D9D9]">{cls.class}</span>
                        </div>
                        <span className="font-mono text-[#A8B8A5] font-semibold">{cls.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Sector Intelligence Assessments Section */}
          {report.sectorAssessments && report.sectorAssessments.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#A8B8A5] flex items-center gap-1.5">
                <ShieldAlert size={13} />
                Sector Impact Assessments &amp; Environmental Favourability
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {report.sectorAssessments.map((sec, idx) => (
                  <div key={idx} className="p-3 rounded-xs bg-[#17191C] border border-[#303438] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#EDEDED]">{sec.label}</span>
                      <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-xs uppercase font-bold ${
                        sec.status === "Favourable"
                          ? "bg-[#22c55e]/20 text-[#4ade80] border border-[#22c55e]/40"
                          : sec.status === "Caution"
                          ? "bg-[#f59e0b]/20 text-[#fbbf24] border border-[#f59e0b]/40"
                          : "bg-[#ef4444]/20 text-[#f87171] border border-[#ef4444]/40"
                      }`}>
                        {sec.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#92979A] leading-relaxed">{sec.summary}</p>
                    <div className="pt-1 border-t border-[#252A30] flex justify-between text-[10px] font-mono text-[#696E71]">
                      <span>{sec.metricName}</span>
                      <span className="text-[#EDEDED] font-medium">{sec.metricValue}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Historical Statistics Table if available */}
          {report.historicalStats && report.historicalStats.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#A8B8A5] flex items-center gap-1.5">
                <Clock size={13} />
                Decadal Historical Epoch Progression
              </h3>
              <div className="p-3.5 rounded-xs bg-[#17191C] border border-[#303438] overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="border-b border-[#303438] text-[10px] text-[#696E71] uppercase">
                      <th className="pb-1.5">Epoch Year</th>
                      <th className="pb-1.5 text-right">Built-up (km²)</th>
                      <th className="pb-1.5 text-right">Vegetation (km²)</th>
                      <th className="pb-1.5 text-right">Water (km²)</th>
                      <th className="pb-1.5 text-right">Structures</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#202429]">
                    {report.historicalStats.map((st) => (
                      <tr key={st.year}>
                        <td className="py-1.5 font-bold text-[#EDEDED]">{st.year}</td>
                        <td className="py-1.5 text-right text-[#ef4444]">{st.builtUpKm2}</td>
                        <td className="py-1.5 text-right text-[#22c55e]">{st.vegetationKm2}</td>
                        <td className="py-1.5 text-right text-[#38bdf8]">{st.waterKm2}</td>
                        <td className="py-1.5 text-right text-[#c084fc]">{st.structures.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* AI Observations List */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#A8B8A5] flex items-center gap-1.5">
              <ShieldAlert size={13} />
              Tactical &amp; Model Observations
            </h3>
            <div className="p-3.5 rounded-xs bg-[#17191C] border border-[#303438] space-y-1.5">
              {report.observations.map((obs, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-[#D7D9D9]">
                  <span className="text-[#A8B8A5] font-mono">0{idx + 1}.</span>
                  <span>{obs}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Execution Audit Footer */}
          <div className="pt-4 border-t border-[#303438] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] font-mono text-[#696E71]">
            <div>
              Specialist Engines: {report.specialistModels.join(" · ")}
            </div>
            <div>
              SatQuery AI Autonomous Remote Sensing Inference Engine
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
