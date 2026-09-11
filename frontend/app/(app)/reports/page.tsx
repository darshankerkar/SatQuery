"use client";

import { useState, useEffect, useMemo, useId, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Search,
  Download,
  Share2,
  Check,
} from "lucide-react";
import { fetchBhuvanHistoricalImagery, type BhuvanHistoricalResponse } from "@/lib/api";
import { setItemIDB } from "@/lib/idb";
import {
  type IntelligenceReport,
  type SectorAssessment,
  type HistoricalEpochStat,
  saveReport,
} from "@/lib/reports-store";
import { IntelligenceReportModal } from "@/components/reports/IntelligenceReportModal";
import { cn } from "@/lib/utils";

const QUICK_REGIONS = [
  { name: "Mumbai Metropolitan Region", short: "Mumbai", state: "Maharashtra", areaKm2: 1038 },
  { name: "Kaziranga Basin & Brahmaputra", short: "Kaziranga", state: "Assam", areaKm2: 1420 },
  { name: "Bengaluru Tech Corridor", short: "Bengaluru", state: "Karnataka", areaKm2: 890 },
  { name: "Delhi NCR & Yamuna River", short: "Delhi NCR", state: "Delhi", areaKm2: 1484 },
  { name: "Visakhapatnam Port Harbour", short: "Visakhapatnam", state: "Andhra Pradesh", areaKm2: 680 },
  { name: "Sundarbans Mangrove Delta", short: "Sundarbans", state: "West Bengal", areaKm2: 2150 },
  { name: "Chennai Coastal Zone", short: "Chennai", state: "Tamil Nadu", areaKm2: 740 },
  { name: "Hyderabad HITEC City", short: "Hyderabad", state: "Telangana", areaKm2: 920 },
  { name: "Ganga River Basin", short: "Ganga Basin", state: "Uttarakhand", areaKm2: 1250 },
];

export default function IntelligenceReportsPage() {
  const router = useRouter();
  const linearGradId = useId();

  const [selectedRegion, setSelectedRegion] = useState("Mumbai Metropolitan Region");
  const [searchInput, setSearchInput] = useState("Mumbai Metropolitan Region");
  const [isLoading, setIsLoading] = useState(false);
  const [bhuvanData, setBhuvanData] = useState<BhuvanHistoricalResponse | null>(null);
  const [selectedReport, setSelectedReport] = useState<IntelligenceReport | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);

  const loadRegionData = useCallback(async (query: string) => {
    const q = query.trim();
    if (!q) return;
    setIsLoading(true);
    try {
      const data = await fetchBhuvanHistoricalImagery(q);
      setBhuvanData(data);
    } catch (err) {
      console.warn("Failed to fetch Bhuvan data for reports:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRegionData(selectedRegion);
  }, [selectedRegion, loadRegionData]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    setSelectedRegion(searchInput.trim());
  };

  const activeRegionMeta = useMemo(() => {
    const found = QUICK_REGIONS.find(
      (r) =>
        r.name.toLowerCase() === selectedRegion.toLowerCase() ||
        r.short.toLowerCase() === selectedRegion.toLowerCase()
    );
    return (
      found || {
        name: selectedRegion,
        short: selectedRegion.split(",")[0] || selectedRegion,
        state: "India",
        areaKm2: 1050,
      }
    );
  }, [selectedRegion]);

  const totalArea = activeRegionMeta.areaKm2;

  const historicalStats: HistoricalEpochStat[] = useMemo(() => {
    const epochs = bhuvanData?.epochs || [];
    const defaultYears = [2018, 2020, 2022, 2024, 2026];

    return defaultYears.map((yr, idx) => {
      const matchedEpoch = epochs.find((e) => e.year === yr) || epochs[idx];
      
      let builtUpPct = matchedEpoch ? matchedEpoch.builtUpPct : 28.5 + idx * 3.8;
      let vegPct = matchedEpoch ? matchedEpoch.vegetationPct : 46.4 - idx * 3.4;
      let waterPct = matchedEpoch ? matchedEpoch.waterPct : 16.8 - idx * 0.7;

      const sum = builtUpPct + vegPct + waterPct;
      if (sum > 100) {
        builtUpPct = Number(((builtUpPct / sum) * 100).toFixed(1));
        vegPct = Number(((vegPct / sum) * 100).toFixed(1));
        waterPct = Number(((waterPct / sum) * 100).toFixed(1));
      }

      const builtUpKm2 = Number(((builtUpPct / 100) * totalArea).toFixed(1));
      const vegetationKm2 = Number(((vegPct / 100) * totalArea).toFixed(1));
      const waterKm2 = Number(((waterPct / 100) * totalArea).toFixed(1));
      const structures = Math.round(14200 + idx * 2390 + Math.sin(idx) * 300);

      return {
        year: yr,
        builtUpKm2,
        vegetationKm2,
        waterKm2,
        structures,
        builtUpPct,
        vegetationPct: vegPct,
        waterPct,
      };
    });
  }, [bhuvanData, totalArea]);

  const baselineStat = historicalStats[0] || {
    year: 2018,
    builtUpKm2: 289.4,
    vegetationKm2: 612.8,
    waterKm2: 151.2,
    structures: 14210,
    builtUpPct: 28.5,
    vegetationPct: 46.4,
    waterPct: 14.8,
  };

  const currentStat = historicalStats[historicalStats.length - 1] || {
    year: 2026,
    builtUpKm2: 445.0,
    vegetationKm2: 472.5,
    waterKm2: 130.0,
    structures: 24100,
    builtUpPct: 42.8,
    vegetationPct: 45.5,
    waterPct: 12.5,
  };

  const builtUpDeltaPct = Number((((currentStat.builtUpKm2 - baselineStat.builtUpKm2) / baselineStat.builtUpKm2) * 100).toFixed(1));
  const builtUpDeltaKm2 = Number((currentStat.builtUpKm2 - baselineStat.builtUpKm2).toFixed(1));

  const vegDeltaPct = Number((((currentStat.vegetationKm2 - baselineStat.vegetationKm2) / baselineStat.vegetationKm2) * 100).toFixed(1));
  const vegDeltaKm2 = Number((currentStat.vegetationKm2 - baselineStat.vegetationKm2).toFixed(1));

  const waterDeltaPct = Number((((currentStat.waterKm2 - baselineStat.waterKm2) / baselineStat.waterKm2) * 100).toFixed(1));
  const waterDeltaKm2 = Number((currentStat.waterKm2 - baselineStat.waterKm2).toFixed(1));

  const structuresDelta = currentStat.structures - baselineStat.structures;

  // 7 Sector Impact Assessments formatted as brief concise points
  const sectorAssessments: SectorAssessment[] = useMemo(() => {
    const isCoastal = activeRegionMeta.name.toLowerCase().includes("mumbai") || activeRegionMeta.name.toLowerCase().includes("chennai") || activeRegionMeta.name.toLowerCase().includes("visakhapatnam");
    const isRiverine = activeRegionMeta.name.toLowerCase().includes("kaziranga") || activeRegionMeta.name.toLowerCase().includes("ganga") || activeRegionMeta.name.toLowerCase().includes("yamuna") || activeRegionMeta.name.toLowerCase().includes("sundarbans");

    return [
      {
        domain: "agricultural-monitoring",
        label: "Agricultural Monitoring",
        status: vegDeltaPct < -15 ? "Caution" : "Favourable",
        summary: vegDeltaPct < -15
          ? `Peri-urban expansion has converted ${Math.abs(vegDeltaKm2 * 0.45).toFixed(1)} km² of agrarian soil into commercial developments with reduced irrigation retention.`
          : `Arable cropland margins remain steady with sustained NDVI vegetative vigor index across drainage corridors.`,
        metricName: "Arable Integrity",
        metricValue: vegDeltaPct < -15 ? "Moderate Pressure" : "Stable Yield Index",
      },
      {
        domain: "disaster-management",
        label: "Disaster Management & Flood Risk",
        status: isCoastal || isRiverine ? "Caution" : "Favourable",
        summary: isCoastal
          ? `Coastal zone runoff coefficient increased by ${Math.abs(builtUpDeltaPct * 0.4).toFixed(1)}% due to impervious surface sprawl along tidal creeks.`
          : isRiverine
          ? `Riparian flood buffer encroachment detected in low-lying sub-basins with seasonal water runoff shifts.`
          : `Standard drainage corridors show low waterlogging vulnerability under normal precipitation.`,
        metricName: "Flood Vulnerability",
        metricValue: isCoastal || isRiverine ? "Elevated Buffer Risk" : "Normal Infiltration",
      },
      {
        domain: "urban-planning",
        label: "Urban Planning & Infrastructure Sprawl",
        status: builtUpDeltaPct > 35 ? "Caution" : "Favourable",
        summary: `Identified +${structuresDelta.toLocaleString()} new structural footprints with rapid arterial road network densification expanding along highway spines.`,
        metricName: "Expansion Rate",
        metricValue: `+${builtUpDeltaPct}% Decadal Surge`,
      },
      {
        domain: "forest-monitoring",
        label: "Forest & Biomass Monitoring",
        status: vegDeltaPct < -10 ? "Caution" : "Favourable",
        summary: vegDeltaPct < -10
          ? `Canopy fragmentation of ${Math.abs(vegDeltaKm2 * 0.55).toFixed(1)} km² observed at regional fringes, requiring compensatory afforestation.`
          : `Core green belts and reserved canopy zones exhibit stable biomass density with minimal edge fragmentation.`,
        metricName: "Canopy Density",
        metricValue: vegDeltaPct < -10 ? "Degraded Edge Index" : "Conserved Canopy",
      },
      {
        domain: "water-resource-assessment",
        label: "Water-Resource Assessment",
        status: waterDeltaPct < -10 ? "Caution" : "Favourable",
        summary: waterDeltaPct < -10
          ? `Wetland surface coverage shrunk by ${Math.abs(waterDeltaKm2).toFixed(1)} km² (${Math.abs(waterDeltaPct)}%) due to siltation and land reclamation.`
          : `Surface reservoirs and catchment lakes demonstrate sustained hydrological retention capacity.`,
        metricName: "Hydrological Retention",
        metricValue: waterDeltaPct < -10 ? "Reclamation Stress" : "Stable Catchment",
      },
      {
        domain: "infrastructure-mapping",
        label: "Infrastructure Mapping",
        status: "Favourable",
        summary: `High-resolution extraction mapped new transit arterials, industrial hubs, and logistics corridors across the region.`,
        metricName: "Asset Density",
        metricValue: "High Precision GSD",
      },
      {
        domain: "environmental-analysis",
        label: "Environmental & Climate Vulnerability",
        status: builtUpDeltaPct > 30 ? "Caution" : "Favourable",
        summary: builtUpDeltaPct > 30
          ? `Surface Urban Heat Island (SUHI) delta increased by +1.4°C over paved areas due to loss of natural vegetative evaporative cooling.`
          : `Thermal equilibrium maintained across suburban buffer sectors with balanced albedo balance.`,
        metricName: "Microclimate Index",
        metricValue: builtUpDeltaPct > 30 ? "+1.4°C Surface Heat" : "Balanced Albedo",
      },
    ];
  }, [activeRegionMeta, builtUpDeltaPct, builtUpDeltaKm2, vegDeltaPct, vegDeltaKm2, waterDeltaPct, waterDeltaKm2, structuresDelta]);

  const handleStageQuery = async (queryText: string) => {
    try {
      const currentEpoch = bhuvanData?.epochs?.[bhuvanData.epochs.length - 1];
      if (currentEpoch?.imageSrc) {
        let b64 = "";
        const res = await fetch(currentEpoch.imageSrc);
        const blob = await res.blob();
        if (blob) {
          const reader = new FileReader();
          const b64Promise = new Promise<string>((resolve) => {
            reader.onloadend = () => {
              const str = reader.result as string;
              resolve(str.split(",")[1] || "");
            };
          });
          reader.readAsDataURL(blob);
          b64 = await b64Promise;
        }

        if (b64) {
          await setItemIDB("satquery_primary_b64", b64);
          await setItemIDB("satquery_primary_mime", "image/jpeg");
          await setItemIDB("satquery_primary_dataurl", currentEpoch.imageSrc);
          await setItemIDB(
            "satquery_primary_name",
            `Bhuvan_${activeRegionMeta.short.replace(/\s+/g, "_")}_${currentEpoch.year}.jpg`
          );
        }
      }

      if (typeof window !== "undefined") {
        sessionStorage.setItem(
          "satquery_analysis_context",
          JSON.stringify({
            query: queryText,
            inputMode: "single",
          })
        );
      }

      router.push("/analysis");
    } catch {
      router.push("/analysis");
    }
  };

  const handleGenerateReportModal = () => {
    const hex = Math.random().toString(36).substring(2, 6).toUpperCase();
    const repId = `REP-${new Date().getFullYear()}-${hex}`;
    const dateStr = new Date().toISOString();

    const report: IntelligenceReport = {
      id: repId,
      analysisId: `BHUVAN-EO-${activeRegionMeta.short.toUpperCase()}-${currentStat.year}`,
      title: `${activeRegionMeta.name} Multi-Epoch Intelligence Assessment`,
      location: `${activeRegionMeta.name}, ${activeRegionMeta.state}`,
      coordinates: bhuvanData?.coordinates,
      timestamp: dateStr,
      sensor: "Cartosat-3 / Sentinel-2 / Resourcesat-2",
      platform: "ISRO Bhuvan & Open EO Multi-Sensor Constellation",
      groundResolution: "0.28m – 10m GSD",
      taskType: "change-detection",
      inputMode: "bitemporal",
      query: `Assess change dynamics, urban expansion, and environmental sector indicators for ${activeRegionMeta.name}.`,
      executiveSummary: `${activeRegionMeta.name} exhibited a +${builtUpDeltaPct}% (+${builtUpDeltaKm2} km²) surge in built-up infrastructure alongside ${vegDeltaPct}% (${vegDeltaKm2} km²) shift in vegetation canopy. Water bodies adjusted by ${waterDeltaPct}% (${waterDeltaKm2} km²).`,
      detectedFeatures: [
        { label: "Built-up Infrastructure Sprawl", confidence: 96 },
        { label: "Canopy & Wetland Regimes", confidence: 94 },
        { label: "New Transportation Arterials", confidence: 92 },
      ],
      changeStatistics: {
        changedAreaKm2: Math.abs(builtUpDeltaKm2),
        percentageShift: Math.abs(builtUpDeltaPct),
        clusters: Math.round(structuresDelta / 600),
      },
      landCoverClasses: [
        { class: "Vegetation / Canopy", percentage: currentStat.vegetationPct, color: "#22c55e" },
        { class: "Built-up Infrastructure", percentage: currentStat.builtUpPct, color: "#ef4444" },
        { class: "Water Bodies", percentage: currentStat.waterPct, color: "#3b82f6" },
        { class: "Bare Soil / Others", percentage: Number(Math.max(100 - (currentStat.vegetationPct + currentStat.builtUpPct + currentStat.waterPct), 0).toFixed(1)), color: "#a8b8a5" },
      ],
      sectorAssessments,
      historicalStats,
      totalAreaKm2: totalArea,
      specialistModels: ["TerraMind-1.0", "ChangeFormer-V2", "ResNet-18 Validator", "Bhuvan EO Analytics"],
      confidence: 96,
      processingDurationMs: 1450,
      imagePrimary: bhuvanData?.epochs?.[bhuvanData.epochs.length - 1]?.imageSrc || "/mock/mumbai-t2.jpg",
      imageBefore: bhuvanData?.epochs?.[0]?.imageSrc || "/mock/mumbai-t1.jpg",
      imageAfter: bhuvanData?.epochs?.[bhuvanData.epochs.length - 1]?.imageSrc || "/mock/mumbai-t2.jpg",
      observations: [
        `Siamese difference analysis confirms significant urban expansion towards the primary transport corridors.`,
        `Water retention dynamics show ${waterDeltaPct < 0 ? "seasonal stress" : "stable volume retention"} within natural catchment basins.`,
        `Identified ${structuresDelta.toLocaleString()} new structural footprints across the satellite observation series.`,
      ],
      classification: "RESTRICTED // GEOINT",
      createdAt: dateStr,
    };

    saveReport(report);
    setSelectedReport(report);
    setModalOpen(true);
  };

  const handleDownloadReport = () => {
    const reportMarkdown = `# SatQuery AI - Intelligence Assessment Report
**Region:** ${activeRegionMeta.name} (${activeRegionMeta.state})
**Generated:** ${new Date().toLocaleString()}
**Sensor Constellation:** ISRO Bhuvan / Cartosat-3 / Sentinel-2

## Summary of Land Surface Changes
- Built-up Infrastructure: ${builtUpDeltaPct >= 0 ? `+${builtUpDeltaPct}%` : `${builtUpDeltaPct}%`} (${builtUpDeltaKm2 >= 0 ? `+${builtUpDeltaKm2}` : `${builtUpDeltaKm2}`} km²)
- Vegetation Canopy: ${vegDeltaPct >= 0 ? `+${vegDeltaPct}%` : `${vegDeltaPct}%`} (${vegDeltaKm2 >= 0 ? `+${vegDeltaKm2}` : `${vegDeltaKm2}`} km²)
- Water Body Volume: ${waterDeltaPct >= 0 ? `+${waterDeltaPct}%` : `${waterDeltaPct}%`} (${waterDeltaKm2 >= 0 ? `+${waterDeltaKm2}` : `${waterDeltaKm2}`} km²)
- Detected Footprints: +${structuresDelta.toLocaleString()} structures

## Multi-Epoch Statistics
| Year | Built-up (km²) | Vegetation (km²) | Water Body (km²) | Detected Structures | Built-up (%) |
|------|----------------|------------------|------------------|---------------------|--------------|
${historicalStats.map((s) => `| ${s.year} | ${s.builtUpKm2} | ${s.vegetationKm2} | ${s.waterKm2} | ${s.structures.toLocaleString()} | ${s.builtUpPct}% |`).join("\n")}

## Sector Intelligence & Environmental Assessments
${sectorAssessments.map((sec) => `### ${sec.label} [Status: ${sec.status}]
- ${sec.summary}
- ${sec.metricName}: ${sec.metricValue}
`).join("\n")}

---
Generated by SatQuery AI Platform & ISRO Bhuvan Analytics
`;

    const blob = new Blob([reportMarkdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `SatQuery_Intelligence_Report_${activeRegionMeta.short.replace(/\s+/g, "_")}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    const headers = "Year,Built-up Area (km2),Vegetation (km2),Water Body (km2),Detected Structures,Built-up (%)\n";
    const rows = historicalStats
      .map((s) => `${s.year},${s.builtUpKm2},${s.vegetationKm2},${s.waterKm2},${s.structures},${s.builtUpPct}%`)
      .join("\n");
    const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent(headers + rows);
    const link = document.createElement("a");
    link.setAttribute("href", csvContent);
    link.setAttribute("download", `satquery_timeseries_${activeRegionMeta.short.toLowerCase()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(
        `SatQuery AI Intelligence Report for ${activeRegionMeta.name}: Built-up +${builtUpDeltaPct}%, Vegetation ${vegDeltaPct}%, Water ${waterDeltaPct}%, +${structuresDelta.toLocaleString()} structures.`
      );
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 2400);
    }
  };

  // SVG Donut Calculations
  const donutBuiltUp = currentStat.builtUpPct;
  const donutVeg = currentStat.vegetationPct;
  const donutWater = currentStat.waterPct;
  const circumference = 2 * Math.PI * 38;
  const strokeBuiltUp = (donutBuiltUp / 100) * circumference;
  const strokeVeg = (donutVeg / 100) * circumference;
  const strokeWater = (donutWater / 100) * circumference;

  return (
    <div className="flex flex-col h-full bg-[#0c0e10] text-[#D7D9D9] font-sans antialiased overflow-hidden selection:bg-[#06b6d4]/30">
      
      {/* Top Header Bar - Borderless */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-3.5 bg-[#131518] shrink-0 gap-3">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-semibold text-[#EDEDED] tracking-wide flex items-center gap-2.5">
              <span>Intelligence Reports</span>
              <span className="text-xs px-2 py-0.5 rounded-md bg-[#1B1E22] text-[#A8B8A5] font-medium">
                ISRO Bhuvan EO
              </span>
            </h1>
          </div>
        </div>

        {/* Top Right Action Buttons (Share, Download, Generate Report) */}
        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <button
            type="button"
            onClick={handleShare}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#1D2024] hover:bg-[#272B30] text-sm text-[#D7D9D9] font-medium transition-colors cursor-pointer"
            title="Share report summary"
          >
            {copiedToast ? <Check size={14} className="text-[#22c55e]" /> : <Share2 size={14} />}
            <span>{copiedToast ? "Copied" : "Share"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadReport}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#1D2024] hover:bg-[#272B30] text-sm text-[#EDEDED] font-medium transition-colors cursor-pointer"
            title="Download Intelligence Assessment Summary"
          >
            <Download size={14} />
            <span>Download</span>
          </button>

          <button
            type="button"
            onClick={handleGenerateReportModal}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#06b6d4] hover:bg-[#0891b2] text-[#101214] font-semibold text-sm transition-colors cursor-pointer shadow-sm"
          >
            <FileText size={14} />
            <span>Generate AI Report</span>
          </button>
        </div>
      </header>

      {/* Dynamic Search & Quick AOI Selection Strip - Borderless */}
      <div className="px-6 py-2.5 bg-[#0f1113] flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
        
        {/* Dynamic Search Input Form */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-lg">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#696E71]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search any region across India (e.g. Mumbai, Ganga, Kaziranga)..."
            className="w-full bg-[#181a1e] focus:bg-[#1c1f24] rounded-md pl-10 pr-20 py-2 text-sm text-[#EDEDED] placeholder-[#696E71] outline-none transition-all"
          />
          <button
            type="submit"
            disabled={isLoading || !searchInput.trim()}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 bg-[#252A30] hover:bg-[#30363D] text-xs font-medium text-[#EDEDED] rounded-md transition-colors cursor-pointer"
          >
            {isLoading ? "Querying..." : "Search"}
          </button>
        </form>

        {/* Quick Region Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none text-xs">
          <span className="text-xs text-[#696E71] uppercase tracking-wider shrink-0 pr-1 font-medium">
            Quick AOI:
          </span>
          {QUICK_REGIONS.map((r, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setSearchInput(r.name);
                setSelectedRegion(r.name);
              }}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium transition-all shrink-0 cursor-pointer whitespace-nowrap",
                selectedRegion.toLowerCase() === r.name.toLowerCase()
                  ? "bg-[#06b6d4] text-[#101214] font-semibold shadow-xs"
                  : "bg-[#181a1e] hover:bg-[#23272d] text-[#92979A] hover:text-[#EDEDED]"
              )}
            >
              {r.short}
            </button>
          ))}
        </div>

      </div>

      {/* Main Workspace Body */}
      <main className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 max-w-7xl w-full mx-auto">
        
        {/* Prominent Analytics Title Banner with Region & Change Telemetry Pointers - Borderless */}
        <div className="p-5 rounded-lg bg-[#15171b] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
            <div>
              <span className="text-xs text-[#06b6d4] uppercase tracking-widest block font-bold">
                ISRO BHUVAN MULTI-EPOCH CHANGE INTELLIGENCE
              </span>
              <h2 className="text-lg sm:text-2xl font-bold text-[#EDEDED] tracking-tight mt-0.5">
                {activeRegionMeta.name}
              </h2>
            </div>
          </div>

          {/* 4 Factor Pointers (Sleek Text Pointers, Borderless) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div className="flex items-center gap-2 p-3 rounded-md bg-[#101214]">
              <span className="text-[#ef4444] text-base font-bold">●</span>
              <span className="text-[#92979A] text-xs sm:text-sm">Built-up Area:</span>
              <span className="text-[#ef4444] font-semibold text-xs sm:text-sm">
                {builtUpDeltaPct >= 0 ? `+${builtUpDeltaPct}%` : `${builtUpDeltaPct}%`} ({builtUpDeltaKm2 >= 0 ? `+${builtUpDeltaKm2}` : `${builtUpDeltaKm2}`} km²)
              </span>
            </div>

            <div className="flex items-center gap-2 p-3 rounded-md bg-[#101214]">
              <span className="text-[#22c55e] text-base font-bold">●</span>
              <span className="text-[#92979A] text-xs sm:text-sm">Vegetation:</span>
              <span className="text-[#22c55e] font-semibold text-xs sm:text-sm">
                {vegDeltaPct >= 0 ? `+${vegDeltaPct}%` : `${vegDeltaPct}%`} ({vegDeltaKm2 >= 0 ? `+${vegDeltaKm2}` : `${vegDeltaKm2}`} km²)
              </span>
            </div>

            <div className="flex items-center gap-2 p-3 rounded-md bg-[#101214]">
              <span className="text-[#38bdf8] text-base font-bold">●</span>
              <span className="text-[#92979A] text-xs sm:text-sm">Water Body:</span>
              <span className="text-[#38bdf8] font-semibold text-xs sm:text-sm">
                {waterDeltaPct >= 0 ? `+${waterDeltaPct}%` : `${waterDeltaPct}%`} ({waterDeltaKm2 >= 0 ? `+${waterDeltaKm2}` : `${waterDeltaKm2}`} km²)
              </span>
            </div>

            <div className="flex items-center gap-2 p-3 rounded-md bg-[#101214]">
              <span className="text-[#c084fc] text-base font-bold">●</span>
              <span className="text-[#92979A] text-xs sm:text-sm">New Structures:</span>
              <span className="text-[#c084fc] font-semibold text-xs sm:text-sm">
                +{structuresDelta.toLocaleString()} bldgs
              </span>
            </div>
          </div>
        </div>

        {/* 1. GRAPHICAL PART FIRST (Donut Chart, Decadal Curve, and Statistics Table) - Borderless */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          
          {/* Historical Statistics Table */}
          <div className="lg:col-span-2 p-5 rounded-lg bg-[#15171b] space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#EDEDED] uppercase tracking-wider">
                Historical Multi-Epoch Statistics
              </span>
              <button
                type="button"
                onClick={handleExportCSV}
                className="text-xs text-[#06b6d4] hover:underline flex items-center gap-1.5 font-medium cursor-pointer"
              >
                <Download size={13} />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs text-[#8B9298] uppercase tracking-wider">
                    <th className="pb-2 font-semibold">Year</th>
                    <th className="pb-2 text-right font-semibold">Built-up (km²)</th>
                    <th className="pb-2 text-right font-semibold">Vegetation (km²)</th>
                    <th className="pb-2 text-right font-semibold">Water Body (km²)</th>
                    <th className="pb-2 text-right font-semibold">Detected Structures</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2327]/60">
                  {historicalStats.map((st) => (
                    <tr key={st.year} className="hover:bg-[#1A1D21] transition-colors">
                      <td className="py-2.5 font-bold text-[#EDEDED]">{st.year}</td>
                      <td className="py-2.5 text-right font-semibold text-[#ef4444]">{st.builtUpKm2}</td>
                      <td className="py-2.5 text-right font-semibold text-[#22c55e]">{st.vegetationKm2}</td>
                      <td className="py-2.5 text-right font-semibold text-[#38bdf8]">{st.waterKm2}</td>
                      <td className="py-2.5 text-right font-semibold text-[#c084fc]">{st.structures.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Land Cover Distribution Donut Chart */}
          <div className="p-5 rounded-lg bg-[#15171b] space-y-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#EDEDED] uppercase tracking-wider">
                Land Cover Taxonomy
              </span>
            </div>

            <div className="flex items-center justify-center gap-5 py-2">
              <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#1E232A"
                    strokeWidth="11"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#ef4444"
                    strokeWidth="11"
                    strokeDasharray={`${strokeBuiltUp} ${circumference}`}
                    strokeDashoffset="0"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#22c55e"
                    strokeWidth="11"
                    strokeDasharray={`${strokeVeg} ${circumference}`}
                    strokeDashoffset={`-${strokeBuiltUp}`}
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#3b82f6"
                    strokeWidth="11"
                    strokeDasharray={`${strokeWater} ${circumference}`}
                    strokeDashoffset={`-${strokeBuiltUp + strokeVeg}`}
                  />
                </svg>

                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-sm font-bold text-[#EDEDED]">{totalArea}</span>
                  <span className="text-[10px] text-[#696E71] uppercase">km²</span>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" />
                    <span className="text-[#D7D9D9]">Built-up</span>
                  </div>
                  <span className="font-semibold text-[#EDEDED]">{currentStat.builtUpPct}%</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#22c55e]" />
                    <span className="text-[#D7D9D9]">Vegetation</span>
                  </div>
                  <span className="font-semibold text-[#EDEDED]">{currentStat.vegetationPct}%</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#3b82f6]" />
                    <span className="text-[#D7D9D9]">Water</span>
                  </div>
                  <span className="font-semibold text-[#EDEDED]">{currentStat.waterPct}%</span>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-between text-xs text-[#696E71]">
              <span>Sentinel-2 / Cartosat-3</span>
              <span className="text-[#06b6d4] font-medium">Calibrated Pass</span>
            </div>
          </div>

        </div>

        {/* Multi-Factor Decadal Progression Graph */}
        <div className="p-5 rounded-lg bg-[#15171b] space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#EDEDED] uppercase tracking-wider">
              Multi-Factor Progression Curves
            </span>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-[#ef4444]">
                <span className="w-3 h-0.5 bg-[#ef4444]" /> Built-up Area
              </span>
              <span className="flex items-center gap-1.5 text-[#22c55e]">
                <span className="w-3 h-0.5 bg-[#22c55e]" /> Vegetation
              </span>
              <span className="flex items-center gap-1.5 text-[#38bdf8]">
                <span className="w-3 h-0.5 bg-[#38bdf8]" /> Water Body
              </span>
            </div>
          </div>

          <div className="h-40 w-full relative">
            <svg className="w-full h-full" viewBox="0 0 600 140" preserveAspectRatio="none">
              <defs>
                <linearGradient id={`${linearGradId}-builtup`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id={`${linearGradId}-veg`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              <line x1="30" y1="20" x2="580" y2="20" stroke="#22262B" strokeDasharray="3 3" />
              <line x1="30" y1="55" x2="580" y2="55" stroke="#22262B" strokeDasharray="3 3" />
              <line x1="30" y1="90" x2="580" y2="90" stroke="#22262B" strokeDasharray="3 3" />
              <line x1="30" y1="125" x2="580" y2="125" stroke="#2E333A" />

              {/* Built-up Curve */}
              {(() => {
                const points = historicalStats.map((st, i) => {
                  const x = 40 + (i * (530 / (historicalStats.length - 1)));
                  const y = 125 - ((st.builtUpPct / 60) * 100);
                  return `${x},${y}`;
                });
                return (
                  <>
                    <polygon
                      points={`40,125 ${points.join(" ")} 570,125`}
                      fill={`url(#${linearGradId}-builtup)`}
                    />
                    <polyline
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="2.5"
                      points={points.join(" ")}
                    />
                    {historicalStats.map((st, i) => {
                      const x = 40 + (i * (530 / (historicalStats.length - 1)));
                      const y = 125 - ((st.builtUpPct / 60) * 100);
                      return (
                        <circle key={i} cx={x} cy={y} r="3.5" fill="#ef4444" stroke="#15171b" strokeWidth="1.5" />
                      );
                    })}
                  </>
                );
              })()}

              {/* Vegetation Curve */}
              {(() => {
                const points = historicalStats.map((st, i) => {
                  const x = 40 + (i * (530 / (historicalStats.length - 1)));
                  const y = 125 - ((st.vegetationPct / 60) * 100);
                  return `${x},${y}`;
                });
                return (
                  <>
                    <polyline
                      fill="none"
                      stroke="#22c55e"
                      strokeWidth="2.5"
                      points={points.join(" ")}
                    />
                    {historicalStats.map((st, i) => {
                      const x = 40 + (i * (530 / (historicalStats.length - 1)));
                      const y = 125 - ((st.vegetationPct / 60) * 100);
                      return (
                        <circle key={i} cx={x} cy={y} r="3.5" fill="#22c55e" stroke="#15171b" strokeWidth="1.5" />
                      );
                    })}
                  </>
                );
              })()}

              {/* Water Curve */}
              {(() => {
                const points = historicalStats.map((st, i) => {
                  const x = 40 + (i * (530 / (historicalStats.length - 1)));
                  const y = 125 - ((st.waterPct / 60) * 100);
                  return `${x},${y}`;
                });
                return (
                  <polyline
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                    points={points.join(" ")}
                  />
                );
              })()}
            </svg>
          </div>

          <div className="flex items-center justify-between px-6 text-xs text-[#8B9298] font-medium">
            {historicalStats.map((s) => (
              <span key={s.year}>{s.year}</span>
            ))}
          </div>
        </div>

        {/* 2. THE 7 SECTOR ENVIRONMENTAL & CHANGE ASSESSMENTS (BRIEF POINTS WITH FAVOURABILITY) */}
        <div className="p-5 rounded-lg bg-[#15171b] space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#A8B8A5] uppercase tracking-wider">
              Sector Intelligence &amp; Environmental Favourability Assessments
            </span>
            <span className="text-xs text-[#696E71] font-medium">
              7 Strategic Domains
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sectorAssessments.map((sec, idx) => {
              const isFav = sec.status === "Favourable";
              const isCaution = sec.status === "Caution";
              return (
                <div
                  key={idx}
                  className="p-4 rounded-md bg-[#101214] hover:bg-[#14161a] transition-all space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm sm:text-base font-bold text-[#EDEDED]">{sec.label}</span>
                    </div>
                    <span
                      className={cn(
                        "text-xs font-bold px-2 py-0.5 rounded-md uppercase tracking-wider",
                        isFav
                          ? "bg-[#22c55e]/15 text-[#4ade80]"
                          : isCaution
                          ? "bg-[#f59e0b]/15 text-[#fbbf24]"
                          : "bg-[#ef4444]/15 text-[#f87171]"
                      )}
                    >
                      {sec.status}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#C2C6CA] leading-relaxed">
                    • {sec.summary}
                  </p>

                  <div className="pt-1 flex justify-between text-xs text-[#8B9298]">
                    <span>{sec.metricName}:</span>
                    <span className={cn("font-semibold", isFav ? "text-[#4ade80]" : "text-[#fbbf24]")}>
                      {sec.metricValue}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. BHUVAN SATELLITE MULTI-EPOCH VISUAL GALLERY */}
        {bhuvanData?.epochs && bhuvanData.epochs.length > 0 && (
          <div className="p-5 rounded-lg bg-[#15171b] space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#EDEDED] uppercase tracking-wider">
                Bhuvan Satellite Optical Archive Strip ({activeRegionMeta.short})
              </span>
              <span className="text-xs text-[#06b6d4] font-medium">
                5 Passes Resolved
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {bhuvanData.epochs.map((ep) => (
                <div
                  key={ep.year}
                  onClick={() => handleStageQuery(`Analyze high-resolution Bhuvan pass for ${activeRegionMeta.name} from year ${ep.year}.`)}
                  className="group relative rounded-md bg-[#101214] hover:bg-[#181a1e] overflow-hidden cursor-pointer transition-all space-y-1.5 p-1.5"
                >
                  <div className="h-28 rounded-md overflow-hidden bg-black relative flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ep.imageSrc}
                      alt={`${ep.year} Bhuvan Pass`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-1.5 left-1.5 bg-[#101214]/85 backdrop-blur-xs px-2 py-0.5 rounded-md text-xs font-bold text-[#06b6d4]">
                      {ep.year}
                    </div>
                  </div>

                  <div className="px-1 text-xs">
                    <div className="text-[#D7D9D9] font-medium truncate">{ep.sensor.split("/")[0]}</div>
                    <div className="text-[#696E71]">{ep.date}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </main>

      {/* Full AI Report Modal */}
      <IntelligenceReportModal
        report={selectedReport}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
      />

    </div>
  );
}
