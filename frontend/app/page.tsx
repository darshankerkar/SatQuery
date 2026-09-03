"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  ArrowRight,
  LogIn,
  LogOut,
  ChevronRight,
  Clock,
} from "lucide-react";

import { SatQueryLogo } from "@/components/ui/SatQueryLogo";
import { useAuth } from "@/lib/auth-context";
import { fetchUserHistory, getStoredToken } from "@/lib/api";
import type { PersistentHistoryItem } from "@/lib/types";

export default function HomePage() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [recentSearches, setRecentSearches] = useState<PersistentHistoryItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    const loadHistory = async () => {
      try {
        const token = getStoredToken();
        if (token) {
          const items = await fetchUserHistory(token);
          if (isMounted) {
            const seenIds = new Set<string>();
            const uniqueItems: PersistentHistoryItem[] = [];
            for (const item of items) {
              if (!seenIds.has(item.id)) {
                seenIds.add(item.id);
                uniqueItems.push(item);
              }
            }
            setRecentSearches(uniqueItems.slice(0, 8));
          }
        } else if (isMounted) {
          setRecentSearches([]);
        }
      } catch {
        // ignore
      }
    };

    loadHistory();

    const handleUpdate = () => {
      loadHistory();
    };
    window.addEventListener("satquery_history_updated", handleUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener("satquery_history_updated", handleUpdate);
    };
  }, [isAuthenticated, user]);


  const formatTimestamp = (iso: string) => {
    try {
      const date = new Date(iso);
      const now = new Date();
      const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 3600 * 24));
      
      const timeStr = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
      if (diffDays === 0) return `Today, ${timeStr}`;
      if (diffDays === 1) return `Yesterday, ${timeStr}`;
      if (diffDays < 7) return `${diffDays} days ago`;
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    } catch {
      return iso;
    }
  };

  const SUGGESTED_QUERIES = [
    {
      title: "Detect buildings and infrastructure",
      prompt: "Identify all building footprints, new developments, and infrastructure expansion in this scene",
      tag: "VQA / GROUNDING",
    },
    {
      title: "Identify bi-temporal changes",
      prompt: "Quantify built-up land conversion and structural changes between these two capture dates",
      tag: "CHANGE DETECTION",
    },
    {
      title: "Map flood inundation & water bodies",
      prompt: "Detect flooded terrain, standing water, and agricultural parcel impact using SAR and optical layers",
      tag: "SAR / FUSION",
    },
  ];

  return (
    <div className="min-h-screen bg-[#101214] text-[#D7D9D9] flex flex-col font-sans selection:bg-[#A8B8A5]/30">
      
      {/* ─────────────────────────────────────────────────────────────
          1. Top Navigation Bar
          ───────────────────────────────────────────────────────────── */}
      <header className="px-5 sm:px-8 py-3.5 flex items-center justify-between border-b border-[#303438] bg-[#17191C]/90 backdrop-blur-md sticky top-0 z-40">
        <Link href="/" className="flex items-center outline-none">
          <SatQueryLogo variant="full" height={32} priority />
        </Link>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center gap-1.5 text-xs text-[#92979A]">
          <Link
            href="/analysis"
            className="px-3 py-1.5 rounded-[2px] hover:text-[#D7D9D9] hover:bg-[#1D2023] transition-colors font-medium"
          >
            Analysis Console
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              className="px-3 py-1.5 rounded-[2px] text-[#7E9A72] hover:bg-[#1D2023] border border-[#7E9A72]/30 font-semibold transition-colors"
            >
              Admin Dashboard
            </Link>
          )}
        </nav>

        {/* Auth CTA / User Status */}
        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2.5">
              <div className="text-right hidden sm:block">
                <p className="text-xs font-semibold text-[#D7D9D9]">
                  {user.full_name || user.username}
                </p>
                <span className="text-[9px] font-mono text-[#7E9A72] uppercase">
                  [{user.role}]
                </span>
              </div>
              <button
                onClick={() => logout()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] bg-[#1D2023] border border-[#303438] hover:border-[#A66B6B] text-xs text-[#92979A] hover:text-[#A66B6B] transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut size={12} />
                <span>Exit</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] bg-[#1D2023] border border-[#303438] hover:border-[#A8B8A5] text-xs text-[#D7D9D9] font-medium transition-colors"
            >
              <LogIn size={13} className="text-[#A8B8A5]" />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. Main Body: Clean, Uncluttered Workspace
          ───────────────────────────────────────────────────────────── */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">

        {/* Hero Welcome Card */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[2px] bg-[#17191C] border border-[#303438] text-[10px] font-mono text-[#A8B8A5]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7E9A72] animate-pulse" />
            <span>REMOTE SENSING MULTIMODAL ASSISTANT</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl font-bold text-[#D7D9D9] tracking-tight">
              {isAuthenticated && user
                ? `Welcome back, ${user.full_name || user.username}`
                : "Welcome to SatQuery AI"}
            </h1>
            <p className="text-sm sm:text-base text-[#92979A] leading-relaxed max-w-2xl">
              Analyze your satellite imagery using natural-language queries across Optical (Cartosat-3), Synthetic Aperture Radar (EOS-04), and Multispectral (Sentinel-2) data.
            </p>
          </div>

          {/* Primary Action Button */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/analysis"
              className="flex items-center gap-2 px-5 py-2.5 rounded-[2px] bg-[#A8B8A5] text-[#101214] font-semibold text-xs sm:text-sm hover:bg-[#7F927C] transition-colors shadow-md cursor-pointer"
            >
              <Plus size={15} />
              <span>Start New Analysis</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* ─────────────────────────────────────────────────────────────
            3. Recent Searches / Recent Analyses Section
            ───────────────────────────────────────────────────────────── */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between border-b border-[#303438] pb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider font-mono text-[#D7D9D9]">
                Recent Searches
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-[2px] bg-[#1D2023] border border-[#303438] text-[#A8B8A5]">
                {recentSearches.length}
              </span>
            </div>
            <Link
              href="/analysis"
              className="text-xs text-[#A8B8A5] hover:underline flex items-center gap-1 font-medium"
            >
              <span>Launch Console</span>
              <ChevronRight size={12} />
            </Link>
          </div>

          {/* Recent List */}
          {isAuthenticated ? (
            recentSearches.length > 0 ? (
              <div className="divide-y divide-[#303438] border border-[#303438] rounded-[2px] bg-[#17191C] overflow-hidden">
                {recentSearches.map((item) => (
                  <Link
                    key={item.id}
                    href={`/results?id=${item.id}`}
                    className="flex items-center justify-between p-3.5 sm:p-4 hover:bg-[#1D2023] transition-colors group cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0 pr-3">
                      <span className="text-base text-[#A8B8A5] shrink-0 mt-0.5">🛰</span>
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs sm:text-sm font-medium text-[#D7D9D9] group-hover:text-[#A8B8A5] transition-colors truncate">
                          {item.query}
                        </p>
                        <div className="flex items-center gap-2 text-[10px] font-mono text-[#696E71]">
                          <span className="px-1.5 py-0.5 rounded-[2px] bg-[#101214] border border-[#303438] text-[#A8B8A5] uppercase">
                            {item.task}
                          </span>
                          <span>●</span>
                          <span>Confidence: {Math.round((item.confidence ?? 0.95) * 100)}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 text-[11px] font-mono text-[#696E71]">
                      {formatTimestamp(item.created_at)}
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="p-8 rounded-[2px] border border-[#303438] bg-[#17191C] text-center space-y-4">
                <div className="w-10 h-10 rounded-[2px] bg-[#1D2023] border border-[#303438] text-[#A8B8A5] flex items-center justify-center mx-auto">
                  <Clock size={18} />
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <h3 className="text-sm font-semibold text-[#D7D9D9]">No Previous Analyses Yet</h3>
                  <p className="text-xs text-[#92979A]">
                    Upload a satellite raster and ask any natural language question. Your analysis history will appear here and in the sidebar.
                  </p>
                </div>
                <Link
                  href="/analysis"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#A8B8A5] text-[#101214] font-semibold text-xs hover:bg-[#7F927C] transition-colors"
                >
                  <Plus size={13} />
                  <span>Start First Analysis</span>
                </Link>
              </div>
            )
          ) : (
            /* Unauthenticated Suggestions */
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SUGGESTED_QUERIES.map((sq, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-[2px] bg-[#17191C] border border-[#303438] hover:border-[#454B50] space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-1">
                    <span className="text-[9px] font-mono text-[#A8B8A5] uppercase">{sq.tag}</span>
                    <h4 className="text-xs font-semibold text-[#D7D9D9]">{sq.title}</h4>
                    <p className="text-[11px] text-[#696E71] line-clamp-2">{sq.prompt}</p>
                  </div>
                  <Link
                    href="/login"
                    className="text-xs text-[#A8B8A5] hover:underline inline-flex items-center gap-1 pt-1 font-medium"
                  >
                    <span>Try with Sign In</span>
                    <ArrowRight size={11} />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

      </main>
    </div>
  );
}
