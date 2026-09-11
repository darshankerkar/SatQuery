"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { getAnalysisResult } from "@/lib/api";
import type { AnalysisResult, EvidenceLayerType } from "@/lib/types";
import { ResultHeader } from "@/components/results/ResultHeader";
import { SatelliteViewer } from "@/components/results/SatelliteViewer";
import { LayerControls } from "@/components/results/LayerControls";
import { BeforeAfterSlider } from "@/components/results/BeforeAfterSlider";
import { BiTemporalComparisonView } from "@/components/results/BiTemporalComparisonView";
import { IntelligenceReportModal } from "@/components/reports/IntelligenceReportModal";
import { generateReportFromResult, type IntelligenceReport } from "@/lib/reports-store";
import { SatelliteLoader } from "@/components/ui/SatelliteLoader";
import { ContinueChatBar } from "@/components/results/ContinueChatBar";
import { Download, FileText } from "lucide-react";

function ResultsInner() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? undefined;
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeReport, setActiveReport] = useState<IntelligenceReport | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const [visibleLayers, setVisibleLayers] = useState<Set<EvidenceLayerType>>(
    new Set(["original", "change-map", "bounding-boxes", "labels"])
  );

  useEffect(() => {
    let isMounted = true;
    const fetchResult = async () => {
      setLoading(true);
      try {
        const r = await getAnalysisResult(id ?? "");
        if (isMounted) {
          setResult(r);
          if (r) {
            setVisibleLayers(
              new Set(
                r.evidence.layers
                  .filter((l) => l.defaultVisible && l.available)
                  .map((l) => l.id)
              )
            );
          }
        }
      } catch {
        // ignore
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchResult();

    return () => {
      isMounted = false;
    };
  }, [id]);


  const handleGenerateReport = () => {
    if (!result) return;
    const rep = generateReportFromResult(result);
    setActiveReport(rep);
    setReportModalOpen(true);
  };

  const handleExportGeoJSON = () => {
    if (!result) return;

    // Build GeoJSON FeatureCollection from detected spatial bounding boxes
    const features = (result.evidence.boundingBoxes || []).map((box, index) => {
      const minX = Number(Number(box.x).toFixed(2));
      const minY = Number(Number(box.y).toFixed(2));
      const maxX = Number((Number(box.x) + Number(box.width)).toFixed(2));
      const maxY = Number((Number(box.y) + Number(box.height)).toFixed(2));

      return {
        type: "Feature",
        id: box.id || `feature-${index + 1}`,
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [minX, minY],
              [maxX, minY],
              [maxX, maxY],
              [minX, maxY],
              [minX, minY],
            ],
          ],
        },
        properties: {
          label: box.label,
          confidence: box.confidence,
          coordinate_system: "Normalized_Raster_Viewport (0-100%)",
          bbox: [minX, minY, maxX, maxY],
        },
      };
    });

    const geojsonPayload = {
      type: "FeatureCollection",
      crs: {
        type: "name",
        properties: {
          name: "urn:ogc:def:crs:OGC:1.3:CRS84",
        },
      },
      metadata: {
        system: "SatQuery AI Remote Sensing Platform",
        analysisId: result.id,
        timestamp: result.createdAt,
        taskType: result.taskType,
        sensor: result.telemetry?.sensor || "Satellite Sensor",
        query: result.query,
        answer: result.answer,
        confidence: result.confidence,
        specialistModel: result.modelsUsed?.join(", ") || "Standard Model",
        resolution: result.telemetry?.gsdMeters ? `${result.telemetry.gsdMeters}m` : "N/A",
        landUseLandCover: result.evidence.lulcClasses || [],
      },
      features,
    };

    const blob = new Blob([JSON.stringify(geojsonPayload, null, 2)], {
      type: "application/geo+json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `satquery_analysis_${result.id}.geojson`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const toggleLayer = (layerId: EvidenceLayerType) => {
    setVisibleLayers((prev) => {
      const next = new Set(prev);
      if (next.has(layerId)) next.delete(layerId);
      else next.add(layerId);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#101214]">
        <SatelliteLoader
          label="Loading remote sensing raster…"
          sublabel="CALIBRATING EPHEMERIS & CRS"
          size="lg"
        />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#101214] text-xs text-[#92979A]">
        Result not found.
      </div>
    );
  }

  const primaryImage = result.imagePrimary ?? result.imageBefore ?? "";

  const isTerraMind = result.taskType === "optical-sar-fusion" || result.inputMode === "optical-sar";
  const isChangeFormer = result.taskType === "change-detection" || result.inputMode === "bitemporal" || Boolean(result.imageBefore && result.imageAfter);
  const isVQA = result.taskType === "vqa";
  const isCaptioning = result.taskType === "captioning";

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#101214] relative">
      {/* Top Header Bar */}
      <ResultHeader result={result} />

      {/* Main Workstation Workspace */}
      <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pb-24">
        {/* Upper Split: Left Layers + Center Satellite Viewport */}
        <div className="min-h-[480px] lg:h-[58vh] flex flex-col md:flex-row border-b border-[#303438] flex-shrink-0">
          {/* Left Panel: Layers */}
          <div className="w-full md:w-56 p-3.5 bg-[#17191C] border-b md:border-b-0 md:border-r border-[#303438] overflow-y-auto flex-shrink-0 flex flex-col justify-between">
            <LayerControls
              layers={result.evidence.layers}
              visibleLayers={visibleLayers}
              onToggle={toggleLayer}
            />

            {/* Quick Actions: Generate AI Report & Export GeoJSON */}
            <div className="mt-4 pt-3 border-t border-[#303438] space-y-2">
              <button
                type="button"
                onClick={handleGenerateReport}
                className="flex items-center gap-1.5 w-full justify-center px-2 py-1.5 rounded-xs bg-[#A8B8A5] hover:bg-[#7F927C] text-[#101214] font-semibold text-xs transition-all cursor-pointer shadow-sm"
                title="Generate and archive an official Satellite Intelligence Dossier"
              >
                <FileText size={12} />
                <span>Generate AI Report</span>
              </button>

              <button
                type="button"
                onClick={handleExportGeoJSON}
                className="flex items-center gap-1.5 w-full justify-center px-2 py-1.5 rounded-xs bg-[#1D2023] border border-[#303438] hover:border-[#454B50] hover:bg-[#23272B] active:scale-[0.98] text-xs text-[#D7D9D9] transition-all cursor-pointer"
                title="Download GeoJSON FeatureCollection with spatial bounding boxes and LULC metadata"
              >
                <Download size={12} className="text-[#A8B8A5]" />
                <span>Export GeoJSON</span>
              </button>
            </div>
          </div>

          {/* Center: Satellite View */}
          <div className="flex-1 min-w-0 bg-[#101214] p-3 overflow-hidden flex flex-col">
            <SatelliteViewer
              result={result}
              activeImageSrc={primaryImage}
              visibleLayers={visibleLayers}
            />
          </div>
        </div>

        {/* Lower Split: Left Evidence + Right Analysis Summary (Spacious Layout) */}
        <div className="min-h-[300px] flex-shrink-0 flex flex-col lg:flex-row bg-[#17191C] divide-y lg:divide-y-0 lg:divide-x divide-[#303438]">
          {/* Evidence Panel */}
          <div className="lg:w-1/2 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#303438] pb-1.5">
              <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono">
                {isTerraMind
                  ? "TerraMind Optical + SAR Analysis"
                  : isChangeFormer
                  ? "Bi-Temporal Change Evidence"
                  : isVQA
                  ? "VQA Spectral & Feature Evidence"
                  : "Scene Surface Evidence"}
              </span>
              <span className="text-[11px] text-[#92979A] font-mono">
                {isTerraMind
                  ? "Sensors: Sentinel-2 (12 Bands) + Sentinel-1 (VV/VH)"
                  : `Sensor: ${result.telemetry?.platform ?? "Cartosat-3"}`}
              </span>
            </div>

            {isTerraMind ? (
              /* TerraMind Forensic Telemetry & Class Statistics */
              <div className="space-y-3">
                {/* 4 Cards: Inputs, Model, Output, Confidence */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {/* Card 1: Inputs */}
                  <div className="p-2.5 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-1">
                    <span className="text-[9px] text-[#696E71] uppercase tracking-wider block font-mono">
                      INPUTS
                    </span>
                    <div className="text-xs font-semibold text-[#D7D9D9]">Sentinel-2 + S1</div>
                    <div className="text-[9px] text-[#92979A] font-mono space-y-0.5">
                      <div>S2: 12 bands (224×224)</div>
                      <div>S1: VV + VH (224×224)</div>
                    </div>
                  </div>

                  {/* Card 2: Model */}
                  <div className="p-2.5 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-1">
                    <span className="text-[9px] text-[#696E71] uppercase tracking-wider block font-mono">
                      MODEL
                    </span>
                    <div className="text-xs font-semibold text-[#06b6d4]">TerraMind 1.0 Tiny</div>
                    <div className="text-[9px] text-[#92979A] font-mono">
                      Official Pretrained
                      <div className="text-[#A8B8A5]">S1GRD + S2L2A → LULC</div>
                    </div>
                  </div>

                  {/* Card 3: Output */}
                  <div className="p-2.5 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-1">
                    <span className="text-[9px] text-[#696E71] uppercase tracking-wider block font-mono">
                      OUTPUT
                    </span>
                    <div className="text-xs font-semibold text-[#D7D9D9]">10 LULC Classes</div>
                    <div className="text-[9px] text-[#92979A] font-mono">
                      224×224 prediction mask
                      <div className="text-[#696E71]">Native TerraMind LULC logits → Softmax → Argmax</div>
                    </div>
                  </div>

                  {/* Card 4: Confidence */}
                  <div className="p-2.5 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-1">
                    <span className="text-[9px] text-[#696E71] uppercase tracking-wider block font-mono">
                      CONFIDENCE
                    </span>
                    <div className="text-xs font-semibold text-[#7E9A72] tabular-nums">
                      {result.confidence}%
                    </div>
                    <div className="text-[9px] text-[#92979A] font-mono leading-tight">
                      Mean Prediction Confidence
                      <div className="text-[8px] text-[#696E71]">Mean maximum softmax probability across predicted pixels.</div>
                    </div>
                  </div>
                </div>

                {/* Land Cover Statistics */}
                <div className="p-3 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-2">
                  <div className="flex items-center justify-between border-b border-[#303438] pb-1">
                    <span className="text-[10px] font-semibold text-[#D7D9D9] uppercase tracking-wider font-mono">
                      Land Cover Statistics
                    </span>
                    <span className="text-[10px] text-[#06b6d4] font-mono">
                      Classes present: {result.evidence.lulcClasses?.length ?? 0} / 10
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {result.evidence.lulcClasses && result.evidence.lulcClasses.length > 0 ? (
                      result.evidence.lulcClasses.map((cls, idx) => (
                        <div key={idx} className="space-y-0.5">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-[1px] flex-shrink-0"
                                style={{ backgroundColor: cls.color }}
                              />
                              <span className="text-[#D7D9D9] font-mono text-[11px]">{cls.class}</span>
                            </div>
                            <span className="text-[#A8B8A5] font-mono font-semibold text-[11px]">
                              {cls.percentage}%
                            </span>
                          </div>
                          <div className="w-full bg-[#101214] h-1.5 rounded-[1px] overflow-hidden">
                            <div
                              className="h-full rounded-[1px]"
                              style={{
                                width: `${Math.min(cls.percentage, 100)}%`,
                                backgroundColor: cls.color,
                              }}
                            />
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-[#92979A] font-mono">No LULC statistics available.</div>
                    )}
                  </div>
                </div>
              </div>
            ) : isChangeFormer ? (
              /* Enhanced Before / After & Disaster Impact Comparison View */
              <BiTemporalComparisonView
                result={result}
                onToggleChangeMap={() => toggleLayer("change-map")}
                onGenerateReport={handleGenerateReport}
                isChangeMapVisible={visibleLayers.has("change-map")}
              />
            ) : (
              /* VQA / Captioning Evidence */
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-0.5">
                    <span className="text-[10px] text-[#696E71] uppercase tracking-wider block font-mono">
                      Land Cover Taxonomy
                    </span>
                    <span className="text-base font-semibold text-[#06b6d4]">
                      {result.evidence.lulcClasses?.length ? `${result.evidence.lulcClasses.length} Regimes` : "Optical Spectral"}
                    </span>
                    <span className="text-[10px] text-[#92979A] block truncate">
                      {result.evidence.lulcClasses?.[0] ? `Dominant: ${result.evidence.lulcClasses[0].percentage}% ${result.evidence.lulcClasses[0].class}` : "Multi-band Spectral Index"}
                    </span>
                  </div>

                  <div className="p-3 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-0.5">
                    <span className="text-[10px] text-[#696E71] uppercase tracking-wider block font-mono">
                      Feature Sectors
                    </span>
                    <span className="text-base font-semibold text-[#D4A84F]">
                      {result.evidence.boundingBoxes.length} Detected
                    </span>
                    <span className="text-[10px] text-[#92979A] block">
                      Geo-referenced WGS84
                    </span>
                  </div>
                </div>

                {/* Land Cover Breakdown for VQA / Captioning if available */}
                {result.evidence.lulcClasses && result.evidence.lulcClasses.length > 0 && (
                  <div className="p-3 rounded-[2px] bg-[#1D2023] border border-[#303438] space-y-2">
                    <div className="flex items-center justify-between border-b border-[#303438] pb-1">
                      <span className="text-[10px] font-semibold text-[#D7D9D9] uppercase tracking-wider font-mono">
                        Spectral Class Distribution
                      </span>
                      <span className="text-[10px] text-[#A8B8A5] font-mono">
                        Optical Indices (ExG / Moisture / Texture)
                      </span>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      {result.evidence.lulcClasses.map((cls, idx) => (
                        <div key={idx} className="space-y-0.5">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-[1px] flex-shrink-0"
                                style={{ backgroundColor: cls.color }}
                              />
                              <span className="text-[#D7D9D9] font-mono text-[11px]">{cls.class}</span>
                            </div>
                            <span className="text-[#A8B8A5] font-mono font-semibold text-[11px]">
                              {cls.percentage}%
                            </span>
                          </div>
                          <div className="w-full bg-[#101214] h-1.5 rounded-[1px] overflow-hidden">
                            <div
                              className="h-full rounded-[1px]"
                              style={{
                                width: `${Math.min(cls.percentage, 100)}%`,
                                backgroundColor: cls.color,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Analysis Summary Panel */}
          <div className="lg:w-1/2 p-4 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#303438] pb-1.5">
                <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono">
                  {isTerraMind ? "TerraMind Inference Summary" : "Analysis"}
                </span>
                <span className="text-xs font-semibold text-[#7E9A72] bg-[#1D2023] px-2 py-0.5 rounded-[2px] border border-[#303438] font-mono">
                  {isTerraMind ? `Mean Prediction Confidence: ${result.confidence}%` : `Confidence ${result.confidence}%`}
                </span>
              </div>

              <div className="p-3.5 rounded-[2px] bg-[#1D2023] border border-[#303438]">
                <p className="text-xs text-[#D7D9D9] leading-relaxed">
                  {result.answer}
                </p>
              </div>

              {/* Execution Models */}
              <div className="space-y-1">
                <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider block font-mono">
                  Specialist Models Executed
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {result.modelsUsed.map((m) => (
                    <span
                      key={m}
                      className="text-[10px] px-2 py-0.5 rounded-[2px] bg-[#101214] border border-[#303438] text-[#A8B8A5] font-mono uppercase"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#303438] flex items-center justify-between text-xs text-[#696E71] gap-2">
              <span className="truncate pr-2 font-mono">Query: &ldquo;{result.query}&rdquo;</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleGenerateReport}
                  className="flex items-center gap-1 text-[11px] font-semibold text-[#A8B8A5] hover:text-white transition-colors cursor-pointer"
                  title="Generate AI Intelligence Dossier"
                >
                  <FileText size={12} />
                  <span>Generate Report</span>
                </button>
                <span className="font-mono">{(result.processingDurationMs / 1000).toFixed(1)}s</span>
              </div>
            </div>
          </div>
        </div>

        {/* ChatGPT-style Continue Chat Bar */}
        <ContinueChatBar result={result} primaryImageSrc={primaryImage} />
      </div>

      {/* Intelligence Report Modal */}
      <IntelligenceReportModal
        report={activeReport}
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
      />
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense>
      <ResultsInner />
    </Suspense>
  );
}
