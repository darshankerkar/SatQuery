"use client";

import { useEffect, useState } from "react";
import { getHistory } from "@/lib/api";
import type { HistoryEntry } from "@/lib/types";
import { HistoryList } from "@/components/history/HistoryList";
import { SatelliteLoader } from "@/components/ui/SatelliteLoader";

export default function HistoryPage() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getHistory().then((data) => {
      setEntries(data);
      setLoading(false);
    });
  }, []);

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#101214]">
      <div className="flex items-center justify-between px-4 h-11 border-b border-[#303438] bg-[#17191C] flex-shrink-0 text-xs">
        <span className="font-semibold uppercase tracking-wider text-[#D7D9D9]">
          Analysis History
        </span>
        {!loading && (
          <span className="text-[11px] text-[#696E71]">
            {entries.length} analyses logged
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="max-w-5xl mx-auto">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <SatelliteLoader
                label="Retrieving imagery catalog logs…"
                sublabel="QUERYING LOCAL CACHE"
                size="md"
              />
            </div>
          ) : (
            <HistoryList entries={entries} />
          )}
        </div>
      </div>
    </div>
  );
}
