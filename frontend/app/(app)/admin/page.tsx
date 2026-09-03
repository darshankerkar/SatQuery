"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Users,
  Layers,
  Activity,
  RefreshCw,
  Search,
  AlertCircle,
  Lock,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import {
  fetchAdminOverview,
  fetchAdminUsers,
  toggleAdminUserStatus,
  getStoredToken,
} from "@/lib/api";
import type { AdminOverview, AdminUserItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SatelliteLoader } from "@/components/ui/SatelliteLoader";

export default function AdminDashboardPage() {
  const { user, isAuthenticated, isAdmin, isLoading: authLoading } = useAuth();

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [usersList, setUsersList] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"users" | "activity" | "analyses">("users");
  const [userSearch, setUserSearch] = useState("");
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);


  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getStoredToken();
      if (!token) throw new Error("No authorization token found.");

      const [ovw, users] = await Promise.all([
        fetchAdminOverview(token),
        fetchAdminUsers(token),
      ]);

      setOverview(ovw);
      setUsersList(users);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load admin telemetry.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const fetchInitial = async () => {
      if (!authLoading) {
        if (!isAuthenticated || !isAdmin) {
          if (isMounted) setLoading(false);
          return;
        }

        if (isMounted) {
          setLoading(true);
          setError(null);
        }

        try {
          const token = getStoredToken();
          if (!token) throw new Error("No authorization token found.");

          const [ovw, users] = await Promise.all([
            fetchAdminOverview(token),
            fetchAdminUsers(token),
          ]);

          if (isMounted) {
            setOverview(ovw);
            setUsersList(users);
          }
        } catch (err: unknown) {
          if (isMounted) {
            const msg = err instanceof Error ? err.message : "Failed to load admin telemetry.";
            setError(msg);
          }
        } finally {
          if (isMounted) setLoading(false);
        }
      }
    };


    fetchInitial();

    return () => {
      isMounted = false;
    };
  }, [authLoading, isAuthenticated, isAdmin]);


  const handleToggleStatus = async (targetUserId: string) => {
    if (targetUserId === user?.id) {
      alert("You cannot deactivate your own active administrator account.");
      return;
    }
    setTogglingUserId(targetUserId);
    try {
      const updated = await toggleAdminUserStatus(targetUserId);
      setUsersList((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, is_active: updated.is_active } : u))
      );
    } catch (err: unknown) {
      alert("Status toggle failed: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setTogglingUserId(null);
    }
  };

  const filteredUsers = usersList.filter(
    (u) =>
      u.username.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      (u.full_name?.toLowerCase().includes(userSearch.toLowerCase()) ?? false)
  );

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  // If not admin, show clear access denied guard
  if (!authLoading && (!isAuthenticated || !isAdmin)) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-[#101214] p-6 text-center font-sans space-y-4">
        <div className="w-12 h-12 rounded-[2px] bg-[#2A1A1A] border border-[#A66B6B]/40 flex items-center justify-center text-[#C96D5D]">
          <Lock size={22} />
        </div>
        <div className="space-y-1 max-w-md">
          <h2 className="text-base font-bold text-[#D7D9D9]">
            Administrator Clearance Required
          </h2>
          <p className="text-xs text-[#92979A]">
            Access to this console requires privileged administrator credentials. Please sign in with an administrator account to view telemetry and user records.
          </p>
        </div>
        <Link
          href="/login?redirect=/admin"
          className="py-2 px-4 rounded-[2px] bg-[#A8B8A5] text-[#101214] font-semibold text-xs hover:bg-[#7F927C] transition-colors"
        >
          Sign In as Administrator →
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#101214] font-sans">
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 h-11 border-b border-[#303438] bg-[#17191C] shrink-0 text-xs">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#1D2023] border border-[#7E9A72]/40 text-[#7E9A72]">
            <ShieldCheck size={13} />
          </div>
          <span className="font-semibold uppercase tracking-wider text-[#D7D9D9]">
            Admin Security &amp; Platform Console
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] bg-[#1D2023] border border-[#303438] text-[10px] font-mono text-[#A8B8A5]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7E9A72] animate-pulse" />
            <span>CLEARANCE: ADMIN</span>
          </div>
          <button
            onClick={loadAdminData}
            className="flex items-center gap-1 text-[11px] text-[#92979A] hover:text-[#D7D9D9] px-2 py-1 rounded-[2px] bg-[#1D2023] border border-[#303438] transition-colors cursor-pointer"
            title="Refresh Admin Data"
          >
            <RefreshCw size={11} className={loading ? "animate-spin text-[#A8B8A5]" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        <div className="max-w-6xl mx-auto space-y-5">

          {/* Error Banner */}
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-[2px] bg-[#2A1A1A] border border-[#A66B6B]/40 text-xs text-[#C96D5D]">
              <AlertCircle size={14} className="flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* KPI Summary Cards */}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <SatelliteLoader label="Gathering platform statistics…" sublabel="FASTAPI SECURE TELEMETRY" size="md" />
            </div>
          ) : overview ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {/* 1. Total Users */}
                <div className="p-3.5 rounded-[2px] bg-[#17191C] border border-[#303438] space-y-1">
                  <div className="flex items-center justify-between text-[#696E71]">
                    <span className="text-[10px] font-semibold uppercase tracking-wider font-mono">Registered Accounts</span>
                    <Users size={14} className="text-[#A8B8A5]" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-[#D7D9D9] tabular-nums">
                    {overview.total_users}
                  </div>
                  <span className="text-[10px] text-[#7E9A72] font-mono">
                    ● {overview.active_users} active accounts
                  </span>
                </div>

                {/* 2. Total Analyses */}
                <div className="p-3.5 rounded-[2px] bg-[#17191C] border border-[#303438] space-y-1">
                  <div className="flex items-center justify-between text-[#696E71]">
                    <span className="text-[10px] font-semibold uppercase tracking-wider font-mono">Analyses Executed</span>
                    <Layers size={14} className="text-[#A8B8A5]" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-[#D7D9D9] tabular-nums">
                    {overview.total_analyses}
                  </div>
                  <span className="text-[10px] text-[#92979A] font-mono">
                    ResNet-18 + Groq agent
                  </span>
                </div>

                {/* 3. Task Model Mix */}
                <div className="p-3.5 rounded-[2px] bg-[#17191C] border border-[#303438] space-y-1 col-span-2">
                  <div className="flex items-center justify-between text-[#696E71]">
                    <span className="text-[10px] font-semibold uppercase tracking-wider font-mono">AI Task Routing Distribution</span>
                    <Activity size={14} className="text-[#7E9A72]" />
                  </div>
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    {Object.entries(overview.task_distribution).map(([task, count]) => (
                      <div key={task} className="flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] bg-[#1D2023] border border-[#303438] text-[11px] font-mono">
                        <span className="text-[#A8B8A5] uppercase font-bold">{task}:</span>
                        <span className="text-[#D7D9D9] font-semibold">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex items-center gap-2 border-b border-[#303438] pb-1">
                <button
                  onClick={() => setActiveTab("users")}
                  className={cn(
                    "px-3 py-1.5 text-xs font-semibold rounded-[2px] transition-colors cursor-pointer",
                    activeTab === "users"
                      ? "bg-[#1D2023] text-[#A8B8A5] border border-[#303438]"
                      : "text-[#92979A] hover:text-[#D7D9D9]"
                  )}
                >
                  User Accounts ({usersList.length})
                </button>
                <button
                  onClick={() => setActiveTab("activity")}
                  className={cn(
                    "px-3 py-1.5 text-xs font-semibold rounded-[2px] transition-colors cursor-pointer",
                    activeTab === "activity"
                      ? "bg-[#1D2023] text-[#A8B8A5] border border-[#303438]"
                      : "text-[#92979A] hover:text-[#D7D9D9]"
                  )}
                >
                  Security Audit Logs ({overview.recent_activity.length})
                </button>
                <button
                  onClick={() => setActiveTab("analyses")}
                  className={cn(
                    "px-3 py-1.5 text-xs font-semibold rounded-[2px] transition-colors cursor-pointer",
                    activeTab === "analyses"
                      ? "bg-[#1D2023] text-[#A8B8A5] border border-[#303438]"
                      : "text-[#92979A] hover:text-[#D7D9D9]"
                  )}
                >
                  Recent System Analyses ({overview.recent_analyses.length})
                </button>
              </div>

              {/* ─────────────────────────────────────────────────────────
                  1. Users Tab
                  ───────────────────────────────────────────────────────── */}
              {activeTab === "users" && (
                <div className="space-y-3">
                  <div className="relative max-w-sm">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#696E71] pointer-events-none" />
                    <input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search accounts by name, username, email…"
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#17191C] border border-[#303438] rounded-[2px] outline-none focus:border-[#A8B8A5] text-[#D7D9D9] placeholder:text-[#696E71]"
                    />
                  </div>

                  <div className="rounded-[2px] border border-[#303438] overflow-hidden bg-[#17191C]">
                    <div className="grid grid-cols-[1.5fr_1.5fr_90px_80px_90px_100px_90px] gap-2 px-3 py-2 border-b border-[#303438] bg-[#1D2023] text-[10px] font-semibold text-[#696E71] uppercase tracking-wider items-center">
                      <div>User Identity</div>
                      <div>Email Address</div>
                      <div>Clearance</div>
                      <div>Status</div>
                      <div>Analyses</div>
                      <div>Created</div>
                      <div className="text-right">Actions</div>
                    </div>

                    <div className="divide-y divide-[#303438]">
                      {filteredUsers.map((u) => (
                        <div
                          key={u.id}
                          className="grid grid-cols-[1.5fr_1.5fr_90px_80px_90px_100px_90px] gap-2 px-3 py-2.5 hover:bg-[#1D2023] transition-colors items-center text-xs"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-semibold text-[#D7D9D9] truncate">
                              {u.full_name || u.username}
                            </p>
                            <p className="text-[10px] font-mono text-[#696E71] truncate">
                              @{u.username}
                            </p>
                          </div>

                          <div className="font-mono text-[11px] text-[#92979A] truncate">
                            {u.email}
                          </div>

                          <div>
                            <span className={cn(
                              "text-[9px] font-mono px-1.5 py-0.5 rounded-[2px] uppercase font-bold",
                              u.role === "admin"
                                ? "bg-[#7E9A72]/20 text-[#7E9A72] border border-[#7E9A72]/40"
                                : "bg-[#A8B8A5]/20 text-[#A8B8A5] border border-[#A8B8A5]/40"
                            )}>
                              {u.role}
                            </span>
                          </div>

                          <div>
                            <span className={cn(
                              "text-[10px] font-mono font-medium",
                              u.is_active ? "text-[#7E9A72]" : "text-[#A66B6B]"
                            )}>
                              {u.is_active ? "● Active" : "○ Disabled"}
                            </span>
                          </div>

                          <div className="font-mono text-[#D7D9D9] tabular-nums">
                            {u.analyses_count}
                          </div>

                          <div className="text-[10px] text-[#696E71] font-mono">
                            {formatDate(u.created_at).split(",")[0]}
                          </div>

                          <div className="text-right">
                            <button
                              onClick={() => handleToggleStatus(u.id)}
                              disabled={togglingUserId === u.id || u.id === user?.id}
                              className={cn(
                                "text-[10px] px-2 py-1 rounded-[2px] border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                                u.is_active
                                  ? "border-[#A66B6B]/50 text-[#A66B6B] hover:bg-[#A66B6B]/10"
                                  : "border-[#7E9A72]/50 text-[#7E9A72] hover:bg-[#7E9A72]/10"
                              )}
                              title={u.id === user?.id ? "Cannot deactivate self" : "Toggle account status"}
                            >
                              {u.is_active ? "Disable" : "Enable"}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────
                  2. Security Audit Logs Tab
                  ───────────────────────────────────────────────────────── */}
              {activeTab === "activity" && (
                <div className="rounded-[2px] border border-[#303438] overflow-hidden bg-[#17191C]">
                  <div className="grid grid-cols-[140px_120px_1fr_130px] gap-2 px-3 py-2 border-b border-[#303438] bg-[#1D2023] text-[10px] font-semibold text-[#696E71] uppercase tracking-wider">
                    <div>Action Event</div>
                    <div>Actor (User)</div>
                    <div>Event Details</div>
                    <div className="text-right">Timestamp</div>
                  </div>

                  <div className="divide-y divide-[#303438]">
                    {overview.recent_activity.map((act) => (
                      <div
                        key={act.id}
                        className="grid grid-cols-[140px_120px_1fr_130px] gap-2 px-3 py-2.5 hover:bg-[#1D2023] transition-colors text-xs items-center"
                      >
                        <div>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-[#101214] border border-[#303438] text-[#A8B8A5]">
                            {act.action}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-[#D7D9D9]">
                          @{act.username}
                        </div>
                        <div className="text-[#92979A] text-[11px] truncate">
                          {act.details}
                        </div>
                        <div className="text-right font-mono text-[10px] text-[#696E71]">
                          {formatDate(act.created_at)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ─────────────────────────────────────────────────────────
                  3. Recent Analyses Tab
                  ───────────────────────────────────────────────────────── */}
              {activeTab === "analyses" && (
                <div className="rounded-[2px] border border-[#303438] overflow-hidden bg-[#17191C]">
                  <div className="grid grid-cols-[60px_1.5fr_1fr_1fr_80px_110px] gap-2 px-3 py-2 border-b border-[#303438] bg-[#1D2023] text-[10px] font-semibold text-[#696E71] uppercase tracking-wider">
                    <div>Preview</div>
                    <div>Query</div>
                    <div>Task &amp; Mode</div>
                    <div>Attributed User</div>
                    <div>Confidence</div>
                    <div className="text-right">Timestamp</div>
                  </div>

                  <div className="divide-y divide-[#303438]">
                    {overview.recent_analyses.map((an) => (
                      <div
                        key={an.id}
                        className="grid grid-cols-[60px_1.5fr_1fr_1fr_80px_110px] gap-2 px-3 py-2.5 hover:bg-[#1D2023] transition-colors text-xs items-center"
                      >
                        <div className="w-12 h-8 rounded-[2px] border border-[#303438] overflow-hidden bg-[#101214] flex-shrink-0">
                          {an.primary_image_thumb ? (
                            <img src={an.primary_image_thumb} alt={an.query} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#696E71]">
                              <Activity size={12} />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 pr-2">
                          <p className="font-medium text-[#D7D9D9] truncate">
                            &ldquo;{an.query}&rdquo;
                          </p>
                        </div>

                        <div>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-[#1D2023] border border-[#A8B8A5]/30 text-[#A8B8A5] uppercase">
                            {an.task}
                          </span>
                        </div>

                        <div className="font-mono text-[11px] text-[#7E9A72]">
                          @{an.username || "analyst"}
                        </div>

                        <div className="font-mono text-[11px] text-[#7E9A72]">
                          {Math.round((an.confidence ?? 0.95) * 100)}%
                        </div>

                        <div className="text-right font-mono text-[10px] text-[#696E71]">
                          {formatDate(an.created_at)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}

        </div>
      </div>
    </div>
  );
}
