"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Satellite,
  ArrowRight,
  Terminal,
  Cpu,
  Maximize2,
  Minimize2,
  X,
} from "lucide-react";
import { PRESET_SCENES } from "@/lib/mock-data";
import { RotatingEarth } from "@/components/landing/RotatingEarth";

const PLATFORMS = [
  {
    agency: "ISRO",
    name: "Cartosat-3",
    type: "Optical VNIR + PAN",
    typeColor: "text-cyan-400/80 border-cyan-500/30 bg-cyan-950/20",
    gsd: "0.28m",
    orbit: "Sun-Synchronous (505 km)",
    description: "Cadastral mapping, high-res urban change detection & infrastructure analysis.",
    bands: ["Panchromatic", "4 Multispectral"],
  },
  {
    agency: "ISRO",
    name: "EOS-04 (RISAT-1)",
    type: "C-Band Synthetic Aperture Radar",
    typeColor: "text-amber-400/80 border-amber-500/30 bg-amber-950/20",
    gsd: "1.0m (FRS-1)",
    orbit: "Polar LEO (529 km)",
    description: "All-weather cloud-penetrating flood mapping, agriculture & soil moisture retrieval.",
    bands: ["Dual Polarimetry", "Quad (VV, VH)"],
  },
  {
    agency: "ESA / Copernicus",
    name: "Sentinel-2 MSI",
    type: "Multi-Spectral Instrument",
    typeColor: "text-emerald-400/80 border-emerald-500/30 bg-emerald-950/20",
    gsd: "10m – 20m",
    orbit: "Sun-Synchronous (786 km)",
    description: "Agrarian vegetation health, coastal water quality & biophysical parameter tracking.",
    bands: ["13 Spectral Bands", "VNIR + SWIR"],
  },
  {
    agency: "Maxar Geospatial",
    name: "WorldView-3",
    type: "Super-Spectral High-Res",
    typeColor: "text-sky-400/80 border-sky-500/30 bg-sky-950/20",
    gsd: "0.31m",
    orbit: "Sun-Synchronous (617 km)",
    description: "Vessel identification, berth logistics, defense visual grounding & material ID.",
    bands: ["VNIR", "8 SWIR", "12 CAVIS"],
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [selectedBand, setSelectedBand] = useState<"rgb" | "nir" | "sar">("rgb");
  const [activePresetIndex, setActivePresetIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activePreset = PRESET_SCENES[activePresetIndex];

  const currentImage =
    activePresetIndex === 0
      ? "/mock/mumbai-t2.jpg"
      : activePresetIndex === 1
      ? "/mock/kaziranga-flood.jpg"
      : "/mock/vizag-port.jpg";

  // Handle ESC key to exit fullscreen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen]);

  return (
    <div className="min-h-screen bg-[#101214] text-[#D7D9D9] flex flex-col font-sans selection:bg-[#A8B8A5]/30">
      {/* 1. Hero Section with 3D Rotating Earth Globe Backdrop */}
      <section className="relative w-full overflow-hidden bg-[#101214] min-h-[540px] lg:min-h-[640px] flex items-center">
        {/* 3D Rotating Earth Canvas */}
        <div className="absolute inset-0 pointer-events-none z-0">
          <RotatingEarth className="w-full h-full opacity-90" />
        </div>

        {/* Soft bottom transition */}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#101214] to-transparent pointer-events-none z-10" />

        {/* Hero Content Overlaid on Left */}
        <div className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-8 py-12">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[2px] bg-[#1D2023]/90 border border-[#303438] text-[10px] font-mono text-[#A8B8A5] backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7E9A72] animate-pulse" />
              <span>MULTIMODAL SATELLITE VISION-LANGUAGE ASSISTANT</span>
            </div>

            <div className="space-y-1">
              <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-[#A8B8A5] tracking-tight">
                Satellite Intelligence
              </h2>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-[#D7D9D9] tracking-tight">
                for Multimodal Earth Observation
              </h1>
            </div>

            <p className="text-xs sm:text-sm text-[#92979A] leading-relaxed max-w-xl">
              Access high-resolution Earth observation data, SAR radar imagery, bi-temporal change detection, and advanced geospatial visual grounding across Infrastructure, Agriculture, Urban Planning, and Disaster Monitoring.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/analysis"
                className="flex items-center gap-2 px-5 py-2.5 rounded-[2px] bg-[#A8B8A5] text-[#101214] font-semibold text-xs hover:bg-[#7F927C] transition-colors shadow-lg cursor-pointer"
              >
                <span>Launch Analysis Console</span>
                <ArrowRight size={13} />
              </Link>

              <Link
                href="/models"
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-[2px] bg-[#17191C]/90 border border-[#303438] text-xs text-[#D7D9D9] hover:bg-[#1D2023] hover:border-[#454B50] transition-colors backdrop-blur-sm"
              >
                <Cpu size={13} className="text-[#A8B8A5]" />
                <span>Explore Neural Models</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Main Workspace Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 space-y-10 relative z-20">

        {/* 3. Interactive GIS Viewport Console (with Fullscreen Support) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between border-b border-[#303438] pb-2">
            <div className="space-y-0.5">
              <span className="text-[10px] font-semibold text-[#A8B8A5] uppercase tracking-wider block font-mono">
                LIVE SATELLITE EXPLOITATION CONSOLE
              </span>
              <h3 className="text-sm font-medium text-[#D7D9D9]">Interactive Mission Workspace</h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#7E9A72] font-mono px-2 py-0.5 rounded-[2px] bg-[#1D2023] border border-[#303438]">
                ● REALTIME RASTER
              </span>
            </div>
          </div>

          {/* Console Container (Normal or Fullscreen Fixed Viewport) */}
          <div
            className={`rounded-[2px] border border-[#303438] bg-[#17191C] overflow-hidden shadow-2xl transition-all duration-200 flex flex-col ${
              isFullscreen
                ? "fixed inset-0 z-[100] h-screen w-screen rounded-none border-none bg-[#101214]"
                : ""
            }`}
          >
            {/* Viewport Top Bar (Always Visible at Top) */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#1D2023] border-b border-[#303438] text-xs shrink-0 z-30">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider">Target AOI:</span>
                <span className="text-[#D7D9D9] font-medium">{activePreset.location}</span>
              </div>

              {/* Spectral Band Toggles & Fullscreen Button */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-[#101214] p-0.5 rounded-[2px] border border-[#303438]">
                  <button
                    onClick={() => setSelectedBand("rgb")}
                    className={`px-2.5 py-1 rounded-[2px] text-xs transition-colors ${
                      selectedBand === "rgb"
                        ? "bg-[#1D2023] text-[#D7D9D9] font-medium border border-[#303438]"
                        : "text-[#92979A] hover:text-[#D7D9D9]"
                    }`}
                  >
                    Natural Color
                  </button>
                  <button
                    onClick={() => setSelectedBand("nir")}
                    className={`px-2.5 py-1 rounded-[2px] text-xs transition-colors ${
                      selectedBand === "nir"
                        ? "bg-[#1D2023] text-[#D7D9D9] font-medium border border-[#303438]"
                        : "text-[#92979A] hover:text-[#D7D9D9]"
                    }`}
                  >
                    False-Color NIR
                  </button>
                  <button
                    onClick={() => setSelectedBand("sar")}
                    className={`px-2.5 py-1 rounded-[2px] text-xs transition-colors ${
                      selectedBand === "sar"
                        ? "bg-[#1D2023] text-[#D7D9D9] font-medium border border-[#303438]"
                        : "text-[#92979A] hover:text-[#D7D9D9]"
                    }`}
                  >
                    SAR Radar
                  </button>
                </div>

                {/* Fullscreen Toggle Button */}
                <button
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-[2px] bg-[#101214] hover:bg-[#1D2023] text-[#D7D9D9] border border-[#303438] text-xs transition-colors cursor-pointer font-mono"
                  title={isFullscreen ? "Exit Fullscreen (ESC)" : "Enter Fullscreen"}
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 size={12} className="text-[#A8B8A5]" />
                      <span>Exit Fullscreen (ESC)</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 size={12} className="text-[#A8B8A5]" />
                      <span>Fullscreen</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Viewport Screen with Real Satellite Imagery */}
            <div
              className={`relative w-full bg-[#101214] overflow-hidden select-none ${
                isFullscreen ? "flex-1 min-h-0" : "h-96 sm:h-[500px] lg:h-[560px]"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentImage}
                alt="Satellite observation scene"
                className={`w-full h-full object-cover transition-all duration-300 ${
                  selectedBand === "nir" ? "hue-rotate-90 saturate-150" : selectedBand === "sar" ? "grayscale contrast-125" : ""
                }`}
                draggable={false}
              />

              {/* Functional Overlays on Mumbai (Preset 0) */}
              {activePresetIndex === 0 && (
                <>
                  <div className="absolute top-[20%] left-[8%] w-[38%] h-[40%] border-2 border-[#D4A84F] bg-[#D4A84F]/15 pointer-events-none">
                    <div className="px-1.5 py-0.5 bg-[#17191C] border border-[#D4A84F] text-[10px] text-[#D4A84F] font-medium inline-block -mt-5">
                      Coastal Reclamation Zone (96%)
                    </div>
                  </div>
                  <div className="absolute top-[28%] left-[62%] w-[32%] h-[46%] border-2 border-[#C96D5D] bg-[#C96D5D]/15 pointer-events-none">
                    <div className="px-1.5 py-0.5 bg-[#17191C] border border-[#C96D5D] text-[10px] text-[#C96D5D] font-medium inline-block -mt-5">
                      Change Detected (+18.4% Built-Up)
                    </div>
                  </div>
                </>
              )}

              {/* Functional Overlays on Kaziranga (Preset 1) */}
              {activePresetIndex === 1 && (
                <>
                  <div className="absolute top-[16%] left-[6%] w-[42%] h-[54%] border-2 border-[#6C9A8B] bg-[#6C9A8B]/20 pointer-events-none">
                    <div className="px-1.5 py-0.5 bg-[#17191C] border border-[#6C9A8B] text-[10px] text-[#6C9A8B] font-medium inline-block -mt-5">
                      Submerged Agricultural Parcels (162.8 km²)
                    </div>
                  </div>
                </>
              )}

              {/* Functional Overlays on Vizag (Preset 2) */}
              {activePresetIndex === 2 && (
                <>
                  <div className="absolute top-[34%] left-[56%] w-[16%] h-[11%] border-2 border-[#D4A84F] bg-[#D4A84F]/15 pointer-events-none">
                    <div className="px-1.5 py-0.5 bg-[#17191C] border border-[#D4A84F] text-[10px] text-[#D4A84F] font-medium inline-block -mt-5">
                      Bulk Carrier (98%)
                    </div>
                  </div>
                  <div className="absolute top-[32%] left-[74%] w-[14%] h-[10%] border-2 border-[#D4A84F] bg-[#D4A84F]/15 pointer-events-none">
                    <div className="px-1.5 py-0.5 bg-[#17191C] border border-[#D4A84F] text-[10px] text-[#D4A84F] font-medium inline-block -mt-5">
                      Cargo Vessel (96%)
                    </div>
                  </div>
                </>
              )}

              {/* Inset Metadata */}
              <div className="absolute bottom-2.5 left-2.5 bg-[#17191C]/90 px-2.5 py-1 rounded-[2px] border border-[#303438] text-[10px] text-[#92979A] font-mono backdrop-blur-sm z-20">
                <span>Sensor: {activePreset.telemetry.platform} · {activePreset.telemetry.gsdMeters}m GSD</span>
              </div>

              <div className="absolute bottom-2.5 right-2.5 bg-[#17191C]/90 px-2 py-1 rounded-[2px] border border-[#303438] text-[10px] text-[#92979A] font-mono backdrop-blur-sm z-20">
                <span>SCALE: 500m</span>
              </div>
            </div>

            {/* Viewport Query Bar (Always Visible at Bottom) */}
            <div className="p-3.5 bg-[#17191C] border-t border-[#303438] space-y-2.5 shrink-0 z-30">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex items-center gap-2 px-3 py-2 rounded-[2px] bg-[#101214] border border-[#303438] flex-1 text-xs">
                  <Terminal size={13} className="text-[#696E71] flex-shrink-0" />
                  <span className="text-[#D7D9D9] truncate font-sans">
                    {activePreset.suggestedQuery}
                  </span>
                </div>
                <button
                  onClick={() => router.push(`/analysis`)}
                  className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#A8B8A5] text-[#101214] text-xs font-medium hover:bg-[#7F927C] transition-colors flex-shrink-0 cursor-pointer"
                >
                  <span>Run Analysis</span>
                  <ArrowRight size={12} />
                </button>
              </div>

              {/* Preset Selector Chips */}
              <div className="flex items-center gap-1.5 pt-1 border-t border-[#303438]/60 overflow-x-auto text-xs">
                <span className="text-[10px] uppercase font-semibold text-[#696E71] flex-shrink-0">
                  Sample Missions:
                </span>
                {PRESET_SCENES.map((scene, idx) => (
                  <button
                    key={scene.id}
                    onClick={() => setActivePresetIndex(idx)}
                    className={`px-2.5 py-0.5 rounded-[2px] text-xs whitespace-nowrap transition-colors ${
                      activePresetIndex === idx
                        ? "bg-[#1D2023] text-[#D7D9D9] font-medium border border-[#303438]"
                        : "text-[#92979A] hover:text-[#D7D9D9]"
                    }`}
                  >
                    {scene.title.split("(")[0].trim()}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Tactical Sensor & Platform Matrix */}
        <section className="space-y-3">
          {/* Section Tactical Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between pb-2 border-b border-[#303438] gap-2">
            <div>
              <span className="text-[10px] font-mono tracking-[0.2em] text-[#A8B8A5] uppercase block mb-0.5">
                [04] SUPPORTED CONSTELLATIONS // ACTIVE SENSORS
              </span>
              <h2 className="text-sm font-semibold text-[#D7D9D9] tracking-tight">
                Supported Earth Observation Platforms
              </h2>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] text-[#A8B8A5] bg-[#17191C] px-2.5 py-1 rounded-[2px] border border-[#303438]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7E9A72] animate-pulse" />
              <span>4 CALIBRATED CONSTELLATIONS</span>
            </div>
          </div>

          {/* Tactical Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {PLATFORMS.map((p, idx) => (
              <div
                key={idx}
                className="group relative bg-[#17191C] border border-[#303438] hover:border-[#454B50] transition-all duration-200 p-3.5 rounded-[2px] flex flex-col justify-between"
              >
                <div>
                  {/* Top Bar: Agency + Status */}
                  <div className="flex items-center justify-between text-[10px] font-mono mb-2">
                    <span className="px-1.5 py-0.5 border border-[#303438] bg-[#1D2023] text-[#92979A]">
                      {p.agency}
                    </span>
                    <span className="flex items-center gap-1 text-[#7E9A72] tracking-wider text-[9px]">
                      <span className="h-1.5 w-1.5 bg-[#7E9A72] rounded-[1px]" />
                      ONLINE [24/7]
                    </span>
                  </div>

                  {/* Title & Sensor Type Accent Pill */}
                  <h3 className="text-sm font-bold text-[#D7D9D9] tracking-tight group-hover:text-[#A8B8A5] transition-colors">
                    {p.name}
                  </h3>
                  <div className="mt-1 mb-2.5">
                    <span className={`inline-block text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] border ${p.typeColor}`}>
                      {p.type}
                    </span>
                  </div>

                  {/* Telemetry Metric Split Grid */}
                  <div className="grid grid-cols-2 border border-[#303438] bg-[#101214] mb-2.5 rounded-[2px]">
                    <div className="p-2 border-r border-[#303438]">
                      <span className="block text-[9px] font-mono tracking-wider text-[#696E71] uppercase">
                        GSD Res
                      </span>
                      <span className="text-xs font-mono font-bold text-[#D7D9D9]">{p.gsd}</span>
                    </div>
                    <div className="p-2">
                      <span className="block text-[9px] font-mono tracking-wider text-[#696E71] uppercase">
                        Orbit
                      </span>
                      <span className="text-xs font-mono font-bold text-[#D7D9D9] truncate block">
                        {p.orbit.split("(")[0].trim()}
                      </span>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-[11px] text-[#92979A] leading-relaxed line-clamp-3">
                    {p.description}
                  </p>
                </div>

                {/* Bands Footer Chips */}
                <div className="mt-3 pt-2 border-t border-[#303438]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[9px] font-mono text-[#696E71] uppercase mr-0.5">Bands:</span>
                    {p.bands.map((band, bIdx) => (
                      <span
                        key={bIdx}
                        className="text-[9px] font-mono px-1.5 py-0.5 bg-[#1D2023] text-[#92979A] border border-[#303438] rounded-[2px]"
                      >
                        {band}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* 5. Minimal GIS Footer */}
      <footer className="border-t border-[#303438] bg-[#17191C] py-3.5 px-4 sm:px-8 text-xs text-[#696E71]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-medium text-[#92979A]">SatQuery</span>
            <span>·</span>
            <span>Multimodal Remote Sensing Intelligence</span>
          </div>
          <span>EPSG:4326 · WGS84 Standard</span>
        </div>
      </footer>
    </div>
  );
}
