"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { fetchBhuvanHistoricalImagery, type BhuvanHistoricalResponse } from "@/lib/api";
import { setItemIDB } from "@/lib/idb";
import { cn } from "@/lib/utils";

const ReactCompareSlider = dynamic(
  () => import("react-compare-slider").then((m) => m.ReactCompareSlider),
  { ssr: false }
);
const ReactCompareSliderImage = dynamic(
  () => import("react-compare-slider").then((m) => m.ReactCompareSliderImage),
  { ssr: false }
);

const QUICK_SEARCH_CHIPS = [
  "Mumbai",
  "Ganga Basin",
  "Kaziranga",
  "Visakhapatnam",
  "Bengaluru",
  "Delhi NCR",
  "Sundarbans",
  "Chennai",
  "Hyderabad",
];

const INITIAL_FALLBACK_DATA: BhuvanHistoricalResponse = {
  status: "success",
  query: "Mumbai Metropolitan Region",
  region_name: "Mumbai Metropolitan Region, India",
  location: "18.9800°N, 72.8200°E",
  coordinates: { lat: 18.98, lng: 72.82, utm: "WGS84 EPSG:4326" },
  bbox: [72.75, 18.88, 72.95, 19.08],
  provider: "ISRO Bhuvan / NRSC Open EO Archive",
  epochs: [
    {
      year: 2018,
      date: "2018-03-22",
      imageSrc: "/mock/mumbai-t1.jpg",
      sensor: "Cartosat-2E PAN+MX",
      gsd: "0.6m GSD",
      cloudCover: "< 1.5%",
      builtUpPct: 28.5,
      vegetationPct: 45.2,
      waterPct: 18.8,
      bareSoilPct: 7.5,
      summary: "Baseline multi-spectral observation from Cartosat-2E showing decadal coastal reference.",
      milestone: "Decadal Baseline Reference Pass",
    },
    {
      year: 2020,
      date: "2020-02-18",
      imageSrc: "/mock/mumbai-t1.jpg",
      sensor: "Sentinel-2B MSI / RISAT-1",
      gsd: "10m GSD",
      cloudCover: "< 2.5%",
      builtUpPct: 32.0,
      vegetationPct: 42.1,
      waterPct: 18.4,
      bareSoilPct: 7.5,
      summary: "Pre-monsoon land conversion with arterial infrastructure foundations detected.",
      milestone: "Civil Foundation & Expansion Phase",
    },
    {
      year: 2022,
      date: "2022-04-05",
      imageSrc: "/mock/mumbai-t2.jpg",
      sensor: "Cartosat-3 High-Res Ortho",
      gsd: "0.28m GSD",
      cloudCover: "< 1.0%",
      builtUpPct: 36.5,
      vegetationPct: 38.4,
      waterPct: 17.8,
      bareSoilPct: 7.3,
      summary: "High-resolution 0.28m pass confirming eastern logistics expansion and density surges.",
      milestone: "Superstructure Erection & Density Surge",
    },
    {
      year: 2024,
      date: "2024-03-14",
      imageSrc: "/mock/mumbai-t2.jpg",
      sensor: "Cartosat-3 MX / Sentinel-2",
      gsd: "0.28m GSD",
      cloudCover: "< 1.0%",
      builtUpPct: 41.2,
      vegetationPct: 34.6,
      waterPct: 17.4,
      bareSoilPct: 6.8,
      summary: "Corridor commissioning and transit arterial operationalization with mangrove buffer zones.",
      milestone: "Corridor Commissioning Pass",
    },
    {
      year: 2026,
      date: "2026-01-20",
      imageSrc: "/mock/mumbai-t2.jpg",
      sensor: "EOS-08 / Cartosat-3 MX",
      gsd: "0.28m GSD",
      cloudCover: "< 1.0%",
      builtUpPct: 44.5,
      vegetationPct: 32.1,
      waterPct: 17.0,
      bareSoilPct: 6.4,
      summary: "Current validated Earth Observation pass showing mature urban grid and coastal barrier retention.",
      milestone: "Current Validated Pass",
    },
  ],
};

export default function TimeMachinePage() {
  const router = useRouter();

  const [searchInput, setSearchInput] = useState("Mumbai");
  const [bhuvanData, setBhuvanData] = useState<BhuvanHistoricalResponse>(INITIAL_FALLBACK_DATA);
  const [activeEpochIndex, setActiveEpochIndex] = useState<number>(0); // Default to Node 1 (2018 Baseline)
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [compareMode, setCompareMode] = useState<boolean>(false);
  const [sliderPos, setSliderPos] = useState<number>(50);
  const [searchCache, setSearchCache] = useState<Record<string, BhuvanHistoricalResponse>>({});

  const epochs = bhuvanData.epochs && bhuvanData.epochs.length > 0 ? bhuvanData.epochs : INITIAL_FALLBACK_DATA.epochs;
  const currentEpoch = epochs[activeEpochIndex] || epochs[0];
  const baselineEpoch = epochs[0];

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying) {
      timer = setInterval(() => {
        setActiveEpochIndex((prev) => {
          if (prev >= epochs.length - 1) return 0;
          return prev + 1;
        });
      }, 2200);
    }
    return () => clearInterval(timer);
  }, [isPlaying, epochs.length]);

  const handleBhuvanSearch = async (queryToSearch: string) => {
    const q = queryToSearch.trim();
    if (!q) return;

    setIsPlaying(false);
    const cacheKey = q.toLowerCase();
    if (searchCache[cacheKey]) {
      setBhuvanData(searchCache[cacheKey]);
      setActiveEpochIndex(0);
      return;
    }

    setIsLoading(true);
    try {
      const data = await fetchBhuvanHistoricalImagery(q);
      setBhuvanData(data);
      setActiveEpochIndex(0);
      setSearchCache((prev) => ({ ...prev, [cacheKey]: data }));
    } catch (err) {
      console.warn("Bhuvan backend search error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleBhuvanSearch(searchInput);
  };

  const handleStageForAnalysis = async () => {
    try {
      let b64 = "";
      const currentSrc = currentEpoch.imageSrc;

      if (currentSrc.startsWith("data:image/")) {
        b64 = currentSrc.split(",")[1] || "";
      } else {
        const res = await fetch(currentSrc);
        const blob = await res.blob();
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
        await setItemIDB("satquery_primary_dataurl", currentSrc);
        await setItemIDB(
          "satquery_primary_name",
          `Bhuvan_${bhuvanData.query.replace(/\s+/g, "_")}_${currentEpoch.year}.jpg`
        );
      }

      if (typeof window !== "undefined") {
        sessionStorage.setItem(
          "satquery_analysis_context",
          JSON.stringify({
            query: `Analyze land cover distribution and infrastructure evolution for ${bhuvanData.region_name} (${currentEpoch.year}).`,
            inputMode: "single",
          })
        );
      }

      router.push("/analysis");
    } catch (err) {
      console.error("Failed to stage historical raster:", err);
      router.push("/analysis");
    }
  };

  const builtUpDelta = (currentEpoch.builtUpPct - baselineEpoch.builtUpPct).toFixed(1);
  const vegDelta = (currentEpoch.vegetationPct - baselineEpoch.vegetationPct).toFixed(1);
  const waterDelta = (currentEpoch.waterPct - baselineEpoch.waterPct).toFixed(1);

  return (
    <div className="flex flex-col h-full bg-[#101214] text-[#D7D9D9] font-sans antialiased overflow-hidden">
      
      {/* Top Header & Search Bar (Clean Typography, No SVG Logos) */}
      <header className="flex flex-col md:flex-row md:items-center justify-between px-5 py-3 border-b border-[#2B3036] bg-[#16181B] shrink-0 gap-3">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-sm font-semibold text-[#EDEDED] tracking-wide">
            TIME MACHINE
          </h1>
          <span className="text-[10px] font-mono tracking-wider px-1.5 py-0.5 rounded-xs bg-[#1D2023] border border-[#303438] text-[#A8B8A5]">
            ISRO BHUVAN / NRSC
          </span>
          <span className="text-[11px] text-[#696E71] hidden sm:inline">
            Historical Satellite Archive
          </span>
        </div>

        {/* Search Input */}
        <form onSubmit={handleFormSubmit} className="flex items-center gap-2 w-full md:w-auto">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search region (e.g. Mumbai, Ganga, Kaziranga)..."
            disabled={isLoading}
            className="w-full md:w-72 bg-[#101214] border border-[#303438] focus:border-[#06b6d4] rounded-xs px-3 py-1.5 text-xs text-[#EDEDED] placeholder-[#696E71] outline-none transition-colors"
          />

          <button
            type="submit"
            disabled={isLoading || !searchInput.trim()}
            className={cn(
              "px-3.5 py-1.5 rounded-xs text-xs font-medium tracking-wide transition-all cursor-pointer shrink-0",
              isLoading || !searchInput.trim()
                ? "bg-[#252A30] text-[#696E71] cursor-not-allowed"
                : "bg-[#06b6d4] hover:bg-[#0891b2] text-[#101214] font-semibold"
            )}
          >
            {isLoading ? "Querying..." : "Search"}
          </button>
        </form>
      </header>

      {/* Quick Search Chips */}
      <div className="px-5 py-2 bg-[#131517] border-b border-[#252A30] flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0 text-xs">
        <span className="text-[10px] font-mono text-[#696E71] uppercase tracking-wider shrink-0 pr-1">
          AOI:
        </span>
        {QUICK_SEARCH_CHIPS.map((chip, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => {
              setSearchInput(chip);
              handleBhuvanSearch(chip);
            }}
            disabled={isLoading}
            className={cn(
              "text-[11px] px-2.5 py-0.5 rounded-xs border transition-all whitespace-nowrap cursor-pointer shrink-0",
              searchInput.toLowerCase() === chip.toLowerCase()
                ? "bg-[#06b6d4]/15 border-[#06b6d4]/60 text-[#06b6d4] font-medium"
                : "bg-[#1A1D20] hover:bg-[#252A30] border-[#2E333A] text-[#92979A] hover:text-[#EDEDED]"
            )}
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Main Workspace Body */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-[#2B3036]">
        
        {/* Left / Center Viewport */}
        <div className="flex-1 flex flex-col min-h-0 bg-[#101214] p-3 sm:p-4 overflow-hidden space-y-3">
          
          {/* Telemetry Header Strip */}
          <div className="flex flex-wrap items-center justify-between text-xs bg-[#16181B] px-3 py-2 rounded-xs border border-[#2B3036] gap-2">
            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-medium text-[#EDEDED] truncate max-w-50 sm:max-w-md">
                {bhuvanData.region_name}
              </span>
              <span className="text-[#40454B]">·</span>
              <span className="font-mono text-[#06b6d4]">
                {currentEpoch.sensor} ({currentEpoch.gsd})
              </span>
            </div>

            {/* Split Comparison Toggle */}
            <button
              type="button"
              onClick={() => setCompareMode((prev) => !prev)}
              className={cn(
                "px-2.5 py-1 rounded-xs text-[11px] font-medium transition-all cursor-pointer border",
                compareMode
                  ? "bg-[#06b6d4] text-[#101214] border-[#06b6d4] font-semibold"
                  : "bg-[#1D2023] hover:bg-[#252A30] text-[#D7D9D9] border-[#303438]"
              )}
            >
              {compareMode ? `Exit Compare` : `Compare ${baselineEpoch.year} vs ${currentEpoch.year}`}
            </button>
          </div>

          {/* Main Satellite View Area */}
          <div className="flex-1 min-h-80 rounded-xs border border-[#2B3036] bg-[#0c0e10] overflow-hidden relative group">
            {isLoading ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-xs text-[#06b6d4]">
                <span className="font-mono text-[11px] tracking-wider animate-pulse">FETCHING HISTORICAL TILES...</span>
                <span className="text-[10px] text-[#696E71] font-mono">BBOX: [{bhuvanData.bbox?.map((n) => n.toFixed(2)).join(", ")}]</span>
              </div>
            ) : compareMode ? (
              <ReactCompareSlider
                defaultPosition={sliderPos}
                onPositionChange={(p) => setSliderPos(p)}
                itemOne={
                  <ReactCompareSliderImage
                    src={baselineEpoch.imageSrc}
                    alt={`${baselineEpoch.year} Baseline`}
                  />
                }
                itemTwo={
                  <ReactCompareSliderImage
                    src={currentEpoch.imageSrc}
                    alt={`${currentEpoch.year} Pass`}
                  />
                }
                style={{ height: "100%", width: "100%" }}
              />
            ) : (
              <div className="w-full h-full relative flex items-center justify-center bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentEpoch.imageSrc}
                  alt={`${currentEpoch.year} Satellite Epoch`}
                  className="w-full h-full object-cover transition-opacity duration-300"
                />

                {/* Clean Corner Telemetry */}
                <div className="absolute top-3 left-3 bg-[#101214]/90 backdrop-blur-sm border border-[#303438] px-2.5 py-1.5 rounded-xs space-y-0.5 text-[10px] font-mono text-[#D7D9D9]">
                  <div className="text-[#06b6d4] font-semibold">
                    BHUVAN EPOCH {currentEpoch.year}
                  </div>
                  <div className="text-[#92979A]">{currentEpoch.date} · {currentEpoch.sensor}</div>
                </div>

                <div className="absolute bottom-3 right-3 bg-[#101214]/90 backdrop-blur-sm border border-[#303438] px-2 py-0.5 rounded-xs text-[10px] font-mono text-[#92979A]">
                  Cloud: {currentEpoch.cloudCover || "< 2.0%"} · EPSG:4326
                </div>
              </div>
            )}
          </div>

          {/* Chronological Timeline Scrubber Bar */}
          <div className="p-3 sm:p-3.5 rounded-xs bg-[#16181B] border border-[#2B3036] space-y-2.5">
            
            {/* Playback Controls & Milestone */}
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  disabled={isLoading}
                  className="px-3 py-1 rounded-xs bg-[#06b6d4] hover:bg-[#0891b2] text-[#101214] font-semibold text-xs transition-colors cursor-pointer"
                >
                  {isPlaying ? "Pause" : "Play Timeline"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setActiveEpochIndex(0);
                  }}
                  className="px-2 py-1 rounded-xs bg-[#1D2023] hover:bg-[#252A30] border border-[#303438] text-[#92979A] hover:text-white text-[11px] transition-colors cursor-pointer"
                >
                  Reset
                </button>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-mono text-[#696E71] uppercase tracking-wider block">Pass</span>
                <span className="text-xs font-medium text-[#EDEDED]">{currentEpoch.milestone}</span>
              </div>
            </div>

            {/* Timeline Stepper */}
            <div className="relative pt-2 pb-1">
              <div className="absolute top-1/2 left-4 right-4 h-0.5 bg-[#2E333A] -translate-y-1/2 z-0" />
              <div
                className="absolute top-1/2 left-4 h-0.5 bg-[#06b6d4] -translate-y-1/2 z-0 transition-all duration-300"
                style={{
                  width: `${(activeEpochIndex / (epochs.length - 1)) * 95}%`,
                }}
              />

              <div className="relative z-10 flex items-center justify-between">
                {epochs.map((ep, idx) => {
                  const isActive = idx === activeEpochIndex;
                  const isPassed = idx <= activeEpochIndex;
                  return (
                    <button
                      key={ep.year}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setActiveEpochIndex(idx);
                      }}
                      className="flex flex-col items-center gap-1 group cursor-pointer focus:outline-none"
                    >
                      <div
                        className={cn(
                          "w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-mono font-bold transition-all",
                          isActive
                            ? "bg-[#06b6d4] text-[#101214] scale-125 ring-3 ring-[#06b6d4]/25"
                            : isPassed
                            ? "bg-[#252A30] text-[#06b6d4] border border-[#06b6d4]"
                            : "bg-[#17191C] text-[#696E71] border border-[#303438]"
                        )}
                      >
                        {idx + 1}
                      </div>
                      <div className="text-center">
                        <span
                          className={cn(
                            "text-[11px] font-mono font-medium block",
                            isActive ? "text-[#EDEDED]" : isPassed ? "text-[#A0A6AC]" : "text-[#555B61]"
                          )}
                        >
                          {ep.year}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

        </div>

        {/* Right Sidebar: Concise Telemetry & Analytics */}
        <div className="w-full lg:w-72 p-4 bg-[#16181B] overflow-y-auto shrink-0 space-y-3.5 text-xs">
          
          <div className="space-y-0.5 border-b border-[#2B3036] pb-2">
            <span className="text-[10px] font-mono font-semibold text-[#06b6d4] uppercase tracking-wider block">
              Observation Summary
            </span>
            <h3 className="text-xs font-semibold text-[#EDEDED]">
              {bhuvanData.region_name} ({currentEpoch.year})
            </h3>
          </div>

          {/* AI Observation Note */}
          <div className="p-3 rounded-xs bg-[#1D2023] border border-[#2B3036] space-y-1">
            <div className="text-[10px] font-mono text-[#06b6d4] uppercase font-semibold">
              Epoch Analysis ({currentEpoch.date})
            </div>
            <p className="text-[11px] text-[#C5C8C9] leading-relaxed">
              {currentEpoch.summary}
            </p>
          </div>

          {/* Verified Land Cover Telemetry */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#696E71] uppercase tracking-wider">
              <span>Land Cover</span>
              <span className="text-[#06b6d4]">Δ vs {baselineEpoch.year}</span>
            </div>

            {/* Built-up */}
            <div className="p-2 rounded-xs bg-[#1D2023] border border-[#2B3036] space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#D7D9D9]">Built-up / Urban</span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span className="text-[#EDEDED] font-medium">{currentEpoch.builtUpPct}%</span>
                  <span className={cn(
                    "text-[10px] font-bold px-1 rounded-xs",
                    Number(builtUpDelta) >= 0 ? "text-[#f87171] bg-[#ef4444]/15" : "text-[#4ade80] bg-[#22c55e]/15"
                  )}>
                    {Number(builtUpDelta) >= 0 ? `+${builtUpDelta}%` : `${builtUpDelta}%`}
                  </span>
                </div>
              </div>
              <div className="w-full bg-[#101214] h-1 rounded-xs overflow-hidden">
                <div className="h-full bg-[#eab308]" style={{ width: `${currentEpoch.builtUpPct}%` }} />
              </div>
            </div>

            {/* Vegetation */}
            <div className="p-2 rounded-xs bg-[#1D2023] border border-[#2B3036] space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#D7D9D9]">Vegetation / Canopy</span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span className="text-[#EDEDED] font-medium">{currentEpoch.vegetationPct}%</span>
                  <span className={cn(
                    "text-[10px] font-bold px-1 rounded-xs",
                    Number(vegDelta) >= 0 ? "text-[#4ade80] bg-[#22c55e]/15" : "text-[#f87171] bg-[#ef4444]/15"
                  )}>
                    {Number(vegDelta) >= 0 ? `+${vegDelta}%` : `${vegDelta}%`}
                  </span>
                </div>
              </div>
              <div className="w-full bg-[#101214] h-1 rounded-xs overflow-hidden">
                <div className="h-full bg-[#22c55e]" style={{ width: `${currentEpoch.vegetationPct}%` }} />
              </div>
            </div>

            {/* Water Bodies */}
            <div className="p-2 rounded-xs bg-[#1D2023] border border-[#2B3036] space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#D7D9D9]">Water Bodies</span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span className="text-[#EDEDED] font-medium">{currentEpoch.waterPct}%</span>
                  <span className={cn(
                    "text-[10px] font-bold px-1 rounded-xs",
                    Number(waterDelta) >= 0 ? "text-[#38bdf8] bg-[#0284c7]/15" : "text-[#f59e0b] bg-[#d97706]/15"
                  )}>
                    {Number(waterDelta) >= 0 ? `+${waterDelta}%` : `${waterDelta}%`}
                  </span>
                </div>
              </div>
              <div className="w-full bg-[#101214] h-1 rounded-xs overflow-hidden">
                <div className="h-full bg-[#3b82f6]" style={{ width: `${currentEpoch.waterPct}%` }} />
              </div>
            </div>
          </div>

          {/* Action CTA */}
          <div className="pt-2 border-t border-[#2B3036]">
            <button
              type="button"
              onClick={handleStageForAnalysis}
              className="w-full py-2 px-3 rounded-xs bg-[#A8B8A5] hover:bg-[#7F927C] text-[#101214] font-semibold text-xs transition-colors cursor-pointer"
            >
              Analyze {currentEpoch.year} in Console →
            </button>
          </div>

        </div>

      </div>

    </div>
  );
}

