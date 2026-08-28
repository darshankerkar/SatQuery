"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Search, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HistoryEntry, InputMode, TaskType } from "@/lib/types";

const TASK_LABELS: Record<TaskType, string> = {
  vqa: "Visual QA",
  captioning: "Captioning",
  grounding: "Grounding",
  "change-detection": "Change Detection",
  "optical-sar-fusion": "Optical-SAR",
};

const MODE_LABELS: Record<InputMode, string> = {
  single: "Single Image",
  bitemporal: "Bi-temporal",
  "optical-sar": "Optical + SAR",
};

const ENTRY_THUMBNAILS: Record<string, string> = {
  "hist-001": "/mock/mumbai-t2.jpg",
  "hist-002": "/mock/vizag-port.jpg",
  "hist-003": "/mock/kaziranga-flood.jpg",
};

type FilterMode = "all" | InputMode;

interface HistoryListProps {
  entries: HistoryEntry[];
}

export function HistoryList({ entries }: HistoryListProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      const matchesSearch =
        e.query.toLowerCase().includes(search.toLowerCase()) ||
        (e.targetLocation?.toLowerCase().includes(search.toLowerCase()) ?? false);
      const matchesFilter = filterMode === "all" || e.inputMode === filterMode;
      return matchesSearch && matchesFilter;
    });
  }, [entries, search, filterMode]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const FILTER_OPTS: { label: string; value: FilterMode }[] = [
    { label: "All Analyses", value: "all" },
    { label: "Single Image", value: "single" },
    { label: "Bi-temporal", value: "bitemporal" },
    { label: "Optical + SAR", value: "optical-sar" },
  ];

  return (
    <div className="space-y-3 font-sans">
      {/* Top Filter & Search Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#696E71] pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by query, target location, or sensor pass…"
            className="w-full pl-7 pr-3 py-1 text-xs bg-[#17191C] border border-[#303438] rounded-[2px] outline-none focus:border-[#A8B8A5] text-[#D7D9D9] placeholder:text-[#696E71]"
          />
        </div>

        <div className="flex items-center gap-1">
          {FILTER_OPTS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setFilterMode(opt.value)}
              className={cn(
                "text-xs px-2.5 py-1 rounded-[2px] border transition-colors",
                filterMode === opt.value
                  ? "border-[#A8B8A5] bg-[#1D2023] text-[#D7D9D9] font-medium"
                  : "border-[#303438] bg-[#17191C] text-[#92979A] hover:text-[#D7D9D9] hover:border-[#454B50]"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Table */}
      <div className="rounded-[2px] border border-[#303438] overflow-hidden bg-[#17191C]">
        {/* Table Header */}
        <div className="grid grid-cols-[60px_2.5fr_1fr_1fr_90px_100px] gap-2 px-3 py-2 border-b border-[#303438] bg-[#1D2023] text-[10px] font-semibold text-[#696E71] uppercase tracking-wider items-center">
          <div>Scene</div>
          <div>Query &amp; AOI Location</div>
          <div>Task Type</div>
          <div>Modality</div>
          <div>Confidence</div>
          <div className="text-right">Timestamp</div>
        </div>

        {/* Table Rows */}
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#92979A]">
            No analysis sessions matching search criteria.
          </div>
        ) : (
          <div className="divide-y divide-[#303438]">
            {filtered.map((entry) => (
              <button
                key={entry.id}
                onClick={() => router.push(`/results?id=${entry.resultId}`)}
                className="grid grid-cols-[60px_2.5fr_1fr_1fr_90px_100px] gap-2 w-full px-3 py-2.5 hover:bg-[#1D2023] transition-colors text-left group items-center"
              >
                {/* Image Thumbnail */}
                <div className="w-12 h-9 rounded-[2px] border border-[#303438] overflow-hidden bg-[#101214] flex-shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ENTRY_THUMBNAILS[entry.id] ?? "/mock/mumbai-t2.jpg"}
                    alt={entry.query}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Query + Location */}
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-medium text-[#D7D9D9] truncate">
                    &ldquo;{entry.query}&rdquo;
                  </p>
                  {entry.targetLocation && (
                    <p className="text-[11px] text-[#696E71] flex items-center gap-1 mt-0.5 truncate">
                      <MapPin size={9} className="text-[#696E71] flex-shrink-0" />
                      <span>{entry.targetLocation}</span>
                    </p>
                  )}
                </div>

                {/* Task Type */}
                <div className="text-xs text-[#A8B8A5] font-medium">
                  {TASK_LABELS[entry.taskType]}
                </div>

                {/* Modality Mode */}
                <div className="text-xs text-[#92979A]">
                  {MODE_LABELS[entry.inputMode]}
                </div>

                {/* Confidence Score */}
                <div className="text-xs font-medium text-[#7E9A72] tabular-nums">
                  {entry.confidence}%
                </div>

                {/* Timestamp */}
                <div className="text-right text-[11px] text-[#696E71]">
                  <span>{formatDate(entry.createdAt).split(",")[0]}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] text-[#696E71] px-1">
        <span>Showing {filtered.length} of {entries.length} cataloged analyses</span>
        <span>Storage: Local Cache</span>
      </div>
    </div>
  );
}
