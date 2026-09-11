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
  UserPlus,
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
import { AddUserModal } from "@/components/admin/AddUserModal";

export default function AdminDashboardPage() {
  const { user, isAuthenticated, isAdmin, isLoading: authLoading } = useAuth();

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [usersList, setUsersList] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"users" | "activity" | "analyses">("users");
  const [userSearch, setUserSearch] = useState("");
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);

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
      <div className="flex flex-col items-center justify-center h-full bg-[#0D0F11] p-6 text-center font-sans space-y-4">
        <div className="w-12 h-12 rounded-full bg-[#1F1516] flex items-center justify-center text-[#E06C75]">
          <Lock size={20} />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h2 className="text-sm font-semibold tracking-wide text-white uppercase font-mono">
            Administrator Clearance Required
          </h2>
          <p className="text-xs text-[#92979A] leading-relaxed">
            Access to this console requires privileged administrator credentials. Please sign in with an administrator account to view telemetry and user records.
          </p>
        </div>
        <Link
          href="/login?redirect=/admin"
          className="py-2 px-4 rounded-[4px] bg-white text-[#101214] font-semibold text-xs hover:bg-[#E0E2E5] transition-colors"
        >
          Sign In as Administrator →
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#0D0F11] font-sans text-[#D7D9D9]">
      {/* Top Header — Boxless & Minimalist */}
      <div className="flex items-center justify-between px-6 sm:px-8 h-14 border-b border-[#1E2227] shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-widest text-[#92979A] font-mono">
            Admin Security &amp; Platform Console
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#A8B8A5]">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#7E9A72] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#7E9A72]" />
            </span>
            <span className="tracking-wide text-[#7E9A72] font-semibold uppercase text-[10px]">CLEARANCE: ADMIN</span>
          </div>
          <button
            onClick={loadAdminData}
            className="flex items-center gap-1.5 text-xs text-[#92979A] hover:text-white transition-colors cursor-pointer"
            title="Refresh Admin Data"
          >
            <RefreshCw size={12} className={loading ? "animate-spin text-[#A8B8A5]" : ""} />
            <span className="font-mono text-[11px]">Refresh</span>
          </button>
        </div>
      </div>

      {/* Main Body — Boxless, Fluid Layout */}
      <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-8">
        <div className="max-w-6xl mx-auto space-y-8">

          {/* Error Banner */}
          {error && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-[4px] bg-[#1F1516] text-xs text-[#E06C75]">
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Boxless KPI Metrics Overview */}
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <SatelliteLoader label="Gathering platform statistics…" sublabel="FASTAPI SECURE TELEMETRY" size="md" />
            </div>
          ) : overview ? (
            <>
              {/* Top Hero Stats Strip */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-6 border-b border-[#1E2227]">
                {/* 1. Total Accounts */}
                <div className="md:col-span-3 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-[#696E71] font-mono flex items-center gap-1.5">
                    <Users size={12} className="text-[#A8B8A5]" />
                    <span>Registered Accounts</span>
                  </div>
                  <div className="text-3xl font-bold font-mono text-white tracking-tight tabular-nums">
                    {overview.total_users}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#7E9A72] font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7E9A72]" />
                    <span>{overview.active_users} active accounts</span>
                  </div>
                </div>

                {/* 2. Analyses Executed */}
                <div className="md:col-span-3 space-y-1.5 md:border-l md:border-[#1E2227] md:pl-6">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-[#696E71] font-mono flex items-center gap-1.5">
                    <Layers size={12} className="text-[#A8B8A5]" />
                    <span>Analyses Executed</span>
                  </div>
                  <div className="text-3xl font-bold font-mono text-white tracking-tight tabular-nums">
                    {overview.total_analyses}
                  </div>
                  <div className="text-[11px] text-[#92979A] font-mono">
                    Multimodal agent pipeline
                  </div>
                </div>

                {/* 3. AI Specialist Task Distribution */}
                <div className="md:col-span-6 space-y-2 md:border-l md:border-[#1E2227] md:pl-6">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-[#696E71] font-mono flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Activity size={12} className="text-[#7E9A72]" />
                      <span>Specialist Model Routing</span>
                    </div>
                    <span className="text-[10px] text-[#555B60] lowercase">realtime telemetry</span>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                    {Object.entries(overview.task_distribution).map(([task, count]) => {
                      const cleanTask = task === "optical-sar-fusion" ? "SAR FUSION" : task.replace(/-/g, " ");
                      return (
                        <div
                          key={task}
                          className="flex items-center gap-2 py-1 px-2.5 rounded-[3px] bg-[#14171A] text-[11px] font-mono hover:bg-[#1A1D21] transition-colors"
                        >
                          <span className="text-[#A8B8A5] uppercase font-medium">{cleanTask}</span>
                          <span className="text-white font-bold tabular-nums">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Boxless Linear-Style Navigation Tabs */}
              <div className="flex items-center justify-between gap-4 border-b border-[#1E2227] pb-0">
                <div className="flex items-center gap-6">
                  <button
                    onClick={() => setActiveTab("users")}
                    className={cn(
                      "pb-3 text-xs font-semibold transition-all cursor-pointer relative",
                      activeTab === "users"
                        ? "text-white"
                        : "text-[#696E71] hover:text-[#D7D9D9]"
                    )}
                  >
                    <span>User Accounts</span>
                    <span className="ml-1.5 font-mono text-[10px] text-[#7E9A72]">
                      ({usersList.length})
                    </span>
                    {activeTab === "users" && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A8B8A5]" />
                    )}
                  </button>

                  <button
                    onClick={() => setActiveTab("activity")}
                    className={cn(
                      "pb-3 text-xs font-semibold transition-all cursor-pointer relative",
                      activeTab === "activity"
                        ? "text-white"
                        : "text-[#696E71] hover:text-[#D7D9D9]"
                    )}
                  >
                    <span>Security Audit Logs</span>
                    <span className="ml-1.5 font-mono text-[10px] text-[#A8B8A5]">
                      ({overview.recent_activity.length})
                    </span>
                    {activeTab === "activity" && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A8B8A5]" />
                    )}
                  </button>

                  <button
                    onClick={() => setActiveTab("analyses")}
                    className={cn(
                      "pb-3 text-xs font-semibold transition-all cursor-pointer relative",
                      activeTab === "analyses"
                        ? "text-white"
                        : "text-[#696E71] hover:text-[#D7D9D9]"
                    )}
                  >
                    <span>Recent Analyses</span>
                    <span className="ml-1.5 font-mono text-[10px] text-[#A8B8A5]">
                      ({overview.recent_analyses.length})
                    </span>
                    {activeTab === "analyses" && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A8B8A5]" />
                    )}
                  </button>
                </div>

                {/* Search Bar & Add User Button on Users Tab */}
                {activeTab === "users" && (
                  <div className="flex items-center gap-2.5 pb-2">
                    <div className="relative">
                      <Search size={13} className="absolute left-2.5 top-2.5 text-[#696E71] pointer-events-none" />
                      <input
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Filter accounts…"
                        className="pl-8 pr-3 py-1.5 text-xs bg-[#14171A] rounded-xs outline-none text-white placeholder:text-[#555B60] focus:bg-[#1A1D21] transition-colors w-40 sm:w-56 font-sans"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAddUserModalOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#06b6d4] hover:bg-[#0891b2] text-[#101214] font-semibold text-xs rounded-xs transition-colors cursor-pointer shrink-0 shadow-xs"
                    >
                      <UserPlus size={13} />
                      <span>Add User</span>
                    </button>
                  </div>
                )}
              </div>

              {/* ─────────────────────────────────────────────────────────
                  1. Users Tab — Boxless Clean Data Grid
                  ───────────────────────────────────────────────────────── */}
              {activeTab === "users" && (
                <div className="space-y-1">
                  <div className="grid grid-cols-[1.5fr_1.5fr_100px_90px_90px_110px_90px] gap-3 px-3 py-2 text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono items-center border-b border-[#1E2227]">
                    <div>User Identity</div>
                    <div>Email Address</div>
                    <div>Clearance</div>
                    <div>Status</div>
                    <div>Analyses</div>
                    <div>Created</div>
                    <div className="text-right">Actions</div>
                  </div>

                  <div className="divide-y divide-[#181B1F]">
                    {filteredUsers.map((u) => (
                      <div
                        key={u.id}
                        className="grid grid-cols-[1.5fr_1.5fr_100px_90px_90px_110px_90px] gap-3 px-3 py-3 hover:bg-[#14171A]/70 transition-colors items-center text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="font-semibold text-white truncate">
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
                            "text-[9px] font-mono px-2 py-0.5 rounded-[2px] uppercase font-bold",
                            u.role === "admin"
                              ? "bg-[#7E9A72]/15 text-[#7E9A72]"
                              : "bg-[#A8B8A5]/15 text-[#A8B8A5]"
                          )}>
                            {u.role}
                          </span>
                        </div>

                        <div>
                          <span className={cn(
                            "text-[10px] font-mono font-medium flex items-center gap-1.5",
                            u.is_active ? "text-[#7E9A72]" : "text-[#A66B6B]"
                          )}>
                            <span className={cn("w-1.5 h-1.5 rounded-full", u.is_active ? "bg-[#7E9A72]" : "bg-[#A66B6B]")} />
                            <span>{u.is_active ? "Active" : "Disabled"}</span>
                          </span>
                        </div>

                        <div className="font-mono text-white tabular-nums">
                          {u.analyses_count}
                        </div>

                        <div className="text-[11px] text-[#696E71] font-mono">
                          {formatDate(u.created_at).split(",")[0]}
                        </div>

                        <div className="text-right">
                          <button
                            onClick={() => handleToggleStatus(u.id)}
                            disabled={togglingUserId === u.id || u.id === user?.id}
                            className={cn(
                              "text-[10px] px-2.5 py-1 rounded-[3px] font-mono transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                              u.is_active
                                ? "text-[#A66B6B] hover:bg-[#A66B6B]/15"
                                : "text-[#7E9A72] hover:bg-[#7E9A72]/15"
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
              )}

              {/* ─────────────────────────────────────────────────────────
                  2. Security Audit Logs Tab — Boxless Clean Rows
                  ───────────────────────────────────────────────────────── */}
              {activeTab === "activity" && (
                <div className="space-y-1">
                  <div className="grid grid-cols-[160px_130px_1fr_140px] gap-3 px-3 py-2 text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono items-center border-b border-[#1E2227]">
                    <div>Action Event</div>
                    <div>Actor</div>
                    <div>Event Details</div>
                    <div className="text-right">Timestamp</div>
                  </div>

                  <div className="divide-y divide-[#181B1F]">
                    {overview.recent_activity.map((act) => (
                      <div
                        key={act.id}
                        className="grid grid-cols-[160px_130px_1fr_140px] gap-3 px-3 py-3 hover:bg-[#14171A]/70 transition-colors text-xs items-center"
                      >
                        <div>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-[2px] bg-[#16191D] text-[#A8B8A5]">
                            {act.action}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-white">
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
                  3. Recent Analyses Tab — Boxless Clean Stream
                  ───────────────────────────────────────────────────────── */}
              {activeTab === "analyses" && (
                <div className="space-y-1">
                  <div className="grid grid-cols-[60px_1.5fr_1fr_1fr_90px_130px] gap-3 px-3 py-2 text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono items-center border-b border-[#1E2227]">
                    <div>Preview</div>
                    <div>Query</div>
                    <div>Specialist Task</div>
                    <div>Attributed User</div>
                    <div>Confidence</div>
                    <div className="text-right">Timestamp</div>
                  </div>

                  <div className="divide-y divide-[#181B1F]">
                    {overview.recent_analyses.map((an) => (
                      <div
                        key={an.id}
                        className="grid grid-cols-[60px_1.5fr_1fr_1fr_90px_130px] gap-3 px-3 py-3 hover:bg-[#14171A]/70 transition-colors text-xs items-center"
                      >
                        <div className="w-12 h-8 rounded-[2px] overflow-hidden bg-[#16191D] shrink-0">
                          {an.primary_image_thumb ? (
                            <img src={an.primary_image_thumb} alt={an.query} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#696E71]">
                              <Activity size={12} />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 pr-2">
                          <p className="font-medium text-white truncate">
                            &ldquo;{an.query}&rdquo;
                          </p>
                        </div>

                        <div>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-[2px] bg-[#14171A] text-[#A8B8A5] uppercase">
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

      {/* Add User Modal */}
      <AddUserModal
        isOpen={isAddUserModalOpen}
        onClose={() => setIsAddUserModalOpen(false)}
        onUserCreated={loadAdminData}
      />
    </div>
  );
}
