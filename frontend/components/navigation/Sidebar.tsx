"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  Plus,
  Layers,
  Menu,
  X,
  PanelLeftClose,
  LogIn,
  LogOut,
  LayoutDashboard,
  Clock,
  FileText,
} from "lucide-react";

import { SatQueryLogo } from "@/components/ui/SatQueryLogo";

import { NavItem } from "./NavItem";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/lib/auth-context";
import { fetchUserHistory, getStoredToken } from "@/lib/api";
import type { PersistentHistoryItem } from "@/lib/types";

export function Sidebar() {

  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentResultId = searchParams.get("id");
  const router = useRouter();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("satquery_sidebar_collapsed");
        return saved !== null ? JSON.parse(saved) : false;
      } catch {
        return false;
      }
    }
    return false;
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState<PersistentHistoryItem[]>([]);

  const getInitials = (name?: string | null, username?: string | null) => {
    const target = (name || username || "SA").trim();
    const parts = target.split(/\s+/);
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return target.slice(0, 2).toUpperCase();
  };

  // Load user history for sidebar
  const loadSidebarHistory = useCallback(async () => {
    try {
      const token = getStoredToken();
      if (token) {
        const items = await fetchUserHistory(token);
        // Ensure strictly unique list by ID and prompt
        const seenIds = new Set<string>();
        const uniqueItems: PersistentHistoryItem[] = [];
        for (const item of items) {
          if (!seenIds.has(item.id)) {
            seenIds.add(item.id);
            uniqueItems.push(item);
          }
        }
        setHistoryItems(uniqueItems);
      } else {
        setHistoryItems([]);
      }
    } catch (err) {
      console.error("Failed to load sidebar history:", err);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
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
            setHistoryItems(uniqueItems);
          }
        } else if (isMounted) {
          setHistoryItems([]);
        }
      } catch (err) {
        console.error("Failed to load sidebar history:", err);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, user]);

  // Listen to custom event and focus for immediate sidebar history updates
  useEffect(() => {
    const handleHistoryUpdate = () => {
      loadSidebarHistory();
    };
    window.addEventListener("satquery_history_updated", handleHistoryUpdate);
    window.addEventListener("focus", handleHistoryUpdate);
    return () => {
      window.removeEventListener("satquery_history_updated", handleHistoryUpdate);
      window.removeEventListener("focus", handleHistoryUpdate);
    };
  }, [loadSidebarHistory]);

  // Save preference to localStorage
  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("satquery_sidebar_collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Keyboard shortcut (Ctrl+B / Cmd+B) to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleCollapsed]);

  // Helper to format date for sidebar item
  const formatHistoryDate = (iso: string) => {
    try {
      const date = new Date(iso);
      const now = new Date();
      const isToday = date.toDateString() === now.toDateString();
      const timeStr = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
      if (isToday) return `Today, ${timeStr}`;
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      if (date.toDateString() === yesterday.toDateString()) return `Yesterday, ${timeStr}`;
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    } catch {
      return "";
    }
  };

  return (
    <>
      {/* ─────────────────────────────────────────────────────────────
          1. Mobile Header Bar (< md)
          ───────────────────────────────────────────────────────────── */}
      <header className="flex md:hidden items-center justify-between px-3 h-11 border-b border-[#303438] bg-[#17191C] select-none shrink-0 z-30">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded-xs bg-[#1D2023] border border-[#303438] text-[#D7D9D9] hover:text-[#A8B8A5] hover:border-[#454B50] transition-colors cursor-pointer"
            title="Open navigation menu"
            aria-label="Open navigation menu"
          >
            <Menu size={15} />
          </button>
          <Link href="/" className="flex items-center outline-none">
            <SatQueryLogo variant="full" height={26} priority />
          </Link>
        </div>

        <div className="flex items-center gap-2">
          {isAuthenticated && (
            <span className={cn(
              "text-[9px] font-mono px-1.5 py-0.5 rounded-xs uppercase font-bold",
              isAdmin ? "bg-[#7E9A72]/20 text-[#7E9A72] border border-[#7E9A72]/40" : "bg-[#A8B8A5]/20 text-[#A8B8A5] border border-[#A8B8A5]/40"
            )}>
              {isAdmin ? "Admin" : "Analyst"}
            </span>
          )}
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. Mobile Drawer Backdrop & Overlay (< md)
          ───────────────────────────────────────────────────────────── */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-40 md:hidden transition-opacity duration-200"
          aria-hidden="true"
        />
      )}

      {/* Mobile Drawer */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 bg-[#101214] border-r border-[#303438] shadow-2xl flex flex-col md:hidden transition-transform duration-300 ease-in-out font-sans",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation drawer"
      >
        {/* Mobile Drawer Header */}
        <div className="flex items-center justify-between px-3 h-12 border-b border-[#303438] bg-[#17191C]">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center outline-none"
          >
            <SatQueryLogo variant="full" height={28} priority />
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1 text-[#696E71] hover:text-[#D7D9D9] transition-colors rounded-[2px] cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X size={15} />
          </button>
        </div>

        {/* New Analysis Action Button */}
        <div className="p-3 border-b border-[#303438]">
          <Link
            href="/analysis"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-[2px] bg-[#A8B8A5] text-[#101214] font-semibold text-xs transition-colors hover:bg-[#7F927C] shadow-sm"
          >
            <Plus size={14} />
            <span>New Analysis</span>
          </Link>
        </div>

        {/* Mobile Navigation & History Content */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
          
          {/* Main Links */}
          <div className="space-y-1">
            <Link
              href="/analysis"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 px-2.5 py-1.5 rounded-[2px] text-xs transition-colors",
                pathname === "/analysis" ? "bg-[#1D2023] text-[#A8B8A5] font-semibold" : "text-[#92979A] hover:text-[#D7D9D9] hover:bg-[#17191C]"
              )}
            >
              <Layers size={14} />
              <span>Analysis Console</span>
            </Link>

            <Link
              href="/timemachine"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 px-2.5 py-1.5 rounded-[2px] text-xs transition-colors",
                pathname === "/timemachine" ? "bg-[#1D2023] text-[#A8B8A5] font-semibold" : "text-[#92979A] hover:text-[#D7D9D9] hover:bg-[#17191C]"
              )}
            >
              <Clock size={14} />
              <span>Time Machine</span>
            </Link>

            <Link
              href="/reports"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 px-2.5 py-1.5 rounded-[2px] text-xs transition-colors",
                pathname === "/reports" ? "bg-[#1D2023] text-[#A8B8A5] font-semibold" : "text-[#92979A] hover:text-[#D7D9D9] hover:bg-[#17191C]"
              )}
            >
              <FileText size={14} />
              <span>Intelligence Reports</span>
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs transition-colors text-white",
                  pathname === "/admin" ? "bg-[#212121] font-semibold" : "text-[#b4b4b4] hover:text-white hover:bg-[#212121]/70"
                )}
              >
                <LayoutDashboard size={14} />
                <span>Admin Dashboard</span>
              </Link>
            )}
          </div>

          {/* ChatGPT-style History Section in Mobile Drawer */}
          <div className="space-y-1.5 border-t border-[#303438] pt-3">
            <div className="flex items-center justify-between px-1 text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono">
              <span>Recent Analyses</span>
              <span className="text-[9px] text-[#A8B8A5]">{historyItems.length}</span>
            </div>

            <div className="space-y-0.5">
              {historyItems.length === 0 ? (
                <p className="px-1 text-[11px] text-[#696E71] italic">
                  No previous analyses. Start a new analysis above.
                </p>
              ) : (
                historyItems.map((item) => (
                  <Link
                    key={item.id}
                    href={`/results?id=${item.id}`}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center justify-between gap-2 px-2 py-1.5 rounded-[2px] text-xs transition-colors group",
                      currentResultId === item.id
                        ? "bg-[#1D2023] text-[#A8B8A5] border border-[#303438]"
                        : "text-[#92979A] hover:text-[#D7D9D9] hover:bg-[#17191C]"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] text-[#A8B8A5]">🛰</span>
                      <span className="truncate">{item.query}</span>
                    </div>
                    <span className="text-[10px] font-mono text-[#696E71] shrink-0">
                      {formatHistoryDate(item.created_at)}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Mobile User Profile / Auth Area */}
        <div className="p-3 border-t border-[#303438] bg-[#101214] shrink-0">
          {isAuthenticated && user ? (
            <div className="flex items-center justify-between gap-2.5 px-1 py-1">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-full bg-[#f59e0b] text-[#121212] font-bold text-xs flex items-center justify-center shrink-0 select-none">
                  {getInitials(user.full_name, user.username)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-white truncate leading-tight">
                    {user.full_name || user.username}
                  </p>
                  <p className="text-[11px] text-[#8e8e8e] truncate leading-tight capitalize mt-0.5">
                    {user.role || "Administrator"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  setMobileOpen(false);
                  router.push('/');
                }}
                className="p-1.5 text-[#8e8e8e] hover:text-white rounded-md transition-colors cursor-pointer shrink-0"
                title="Sign Out"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-[#212121] hover:bg-[#2c2c2c] text-xs text-white font-medium"
            >
              <LogIn size={14} className="text-[#A8B8A5]" />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. Desktop Collapsible Sidebar (>= md)
          ───────────────────────────────────────────────────────────── */}
      <aside
        className={cn(
          "hidden md:flex flex-col h-full bg-[#101214] border-r border-[#303438] z-30 select-none shrink-0 overflow-hidden transition-[width] duration-300 ease-in-out font-sans",
          collapsed ? "w-14" : "w-64"
        )}
        aria-label="Desktop sidebar"
      >
        {/* Desktop Header */}
        <div className="flex items-center justify-between px-2.5 h-13 border-b border-[#303438] bg-[#17191C] shrink-0">
          {collapsed ? (
            <div className="flex items-center justify-center w-full">
              <Tooltip>
                <TooltipTrigger render={<div />}>
                  <button
                    onClick={toggleCollapsed}
                    className="p-1 hover:opacity-85 transition-opacity cursor-pointer flex items-center justify-center"
                    title="Expand sidebar (Ctrl+B)"
                    aria-label="Expand sidebar"
                  >
                    <SatQueryLogo variant="mark" size={30} priority />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right" className="text-xs bg-[#17191C] border-[#303438] text-[#D7D9D9]">
                  Expand Sidebar (Ctrl+B)
                </TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <>
              <Link
                href="/"
                className="flex items-center outline-none overflow-hidden min-w-0 group"
                title="SatQuery Home"
              >
                <SatQueryLogo variant="full" height={36} priority />
              </Link>

              <button
                onClick={toggleCollapsed}
                className="p-1 text-[#696E71] hover:text-[#D7D9D9] hover:bg-[#1D2023] transition-colors rounded-[2px] shrink-0 cursor-pointer ml-1"
                title="Collapse sidebar (Ctrl+B)"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose size={14} />
              </button>
            </>
          )}
        </div>

        {/* New Analysis Action Button */}
        <div className="p-2 border-b border-[#303438] shrink-0">
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger render={<div className="w-full" />}>
                <Link
                  href="/analysis"
                  className="flex items-center justify-center w-full py-1.5 rounded-[2px] bg-[#A8B8A5] text-[#101214] font-semibold text-xs transition-colors hover:bg-[#7F927C]"
                  aria-label="New Analysis"
                >
                  <Plus size={14} className="flex-shrink-0" />
                </Link>
              </TooltipTrigger>
              <TooltipContent
                side="right"
                className="text-xs bg-[#17191C] border-[#303438] text-[#D7D9D9] font-sans px-2.5 py-1"
              >
                New Analysis
              </TooltipContent>
            </Tooltip>
          ) : (
            <Link
              href="/analysis"
              className="flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-[2px] bg-[#A8B8A5] text-[#101214] font-semibold text-xs transition-colors hover:bg-[#7F927C] shadow-sm"
            >
              <Plus size={13} className="flex-shrink-0" />
              <span className="truncate">New Analysis</span>
            </Link>
          )}
        </div>

        {/* Main Body: ChatGPT-style Persistent History & Navigation */}
        <div className="flex-1 min-h-0 flex flex-col px-1.5 py-2 space-y-2 text-xs overflow-hidden">
          
          {/* Main Navigation Links */}
          <div className="shrink-0">
            {!collapsed && (
              <p className="px-2 pb-1 text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono">
                Workspace
              </p>
            )}
            <nav className="space-y-0.5">
              <NavItem
                href="/analysis"
                icon={Layers}
                label="Analysis Console"
                collapsed={collapsed}
              />
              <NavItem
                href="/timemachine"
                icon={Clock}
                label="Time Machine"
                collapsed={collapsed}
              />
              <NavItem
                href="/reports"
                icon={FileText}
                label="Intelligence Reports"
                collapsed={collapsed}
              />
              {isAdmin && (
                <NavItem
                  href="/admin"
                  icon={LayoutDashboard}
                  label="Admin Dashboard"
                  collapsed={collapsed}
                />
              )}
            </nav>
          </div>

          {/* ChatGPT-style History Section in Sidebar */}
          {!collapsed ? (
            <div className="flex-1 min-h-0 flex flex-col border-t border-[#303438] pt-2 mt-1 overflow-hidden">
              <div className="flex items-center justify-between px-2 pb-1.5 text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono shrink-0">
                <span>Recent Analyses</span>
                <span className="text-[9px] text-[#A8B8A5]">{historyItems.length}</span>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-0.5">
                {historyItems.length === 0 ? (
                  <p className="px-2 py-2 text-[11px] text-[#696E71] italic leading-relaxed">
                    No recent analyses. Click &ldquo;+ New Analysis&rdquo; above.
                  </p>
                ) : (
                  historyItems.map((item) => (
                    <Link
                      key={item.id}
                      href={`/results?id=${item.id}`}
                      className={cn(
                        "flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg text-xs transition-colors group",
                        currentResultId === item.id
                          ? "bg-[#212121] text-white font-medium"
                          : "text-[#92979A] hover:text-[#D7D9D9] hover:bg-[#17191C]"
                      )}
                      title={item.query}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[10px] text-[#A8B8A5] flex-shrink-0">🛰</span>
                        <span className="truncate text-[11px] font-medium">{item.query}</span>
                      </div>
                      <span className="text-[9px] font-mono text-[#696E71] shrink-0">
                        {formatHistoryDate(item.created_at)}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="border-t border-[#303438] pt-2 flex flex-col items-center gap-1 shrink-0">
              <Tooltip>
                <TooltipTrigger render={<div className="flex justify-center w-full" />}>
                  <Link
                    href="/analysis"
                    className="p-2 rounded-lg text-[#92979A] hover:text-[#D7D9D9] hover:bg-[#1D2023] transition-colors"
                  >
                    <Clock size={15} />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right" className="text-xs bg-[#17191C] border-[#303438] text-[#D7D9D9]">
                  {historyItems.length} Saved Analyses
                </TooltipContent>
              </Tooltip>
            </div>
          )}

        </div>

        {/* Desktop User Profile / Auth Area */}
        <div className="p-2.5 border-t border-[#303438] bg-[#101214] shrink-0">
          {isAuthenticated && user ? (
            collapsed ? (
              <div className="flex flex-col items-center gap-2">
                <Tooltip>
                  <TooltipTrigger render={<div className="flex justify-center w-full" />}>
                    <div className="w-8 h-8 rounded-full bg-[#f59e0b] text-[#121212] font-bold text-xs flex items-center justify-center select-none shadow-xs">
                      {getInitials(user.full_name, user.username)}
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="text-xs bg-[#212121] border border-white/10 text-white">
                    <span>{user.full_name || user.username} ({user.role})</span>
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger render={<div className="flex justify-center w-full" />}>
                    <button
                      type="button"
                      onClick={async () => { await logout(); router.push('/'); }}
                      className="p-1 text-[#8e8e8e] hover:text-white rounded-md transition-colors cursor-pointer"
                      title="Sign Out"
                    >
                      <LogOut size={16} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="text-xs bg-[#212121] border border-white/10 text-white">
                    Sign Out
                  </TooltipContent>
                </Tooltip>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 px-1 py-1">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-full bg-[#f59e0b] text-[#121212] font-bold text-xs flex items-center justify-center shrink-0 select-none">
                    {getInitials(user.full_name, user.username)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-white truncate leading-tight">
                      {user.full_name || user.username}
                    </p>
                    <p className="text-[11px] text-[#8e8e8e] truncate leading-tight capitalize mt-0.5">
                      {user.role || "Administrator"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => { await logout(); router.push('/'); }}
                  className="p-1.5 text-[#8e8e8e] hover:text-white rounded-md transition-colors cursor-pointer shrink-0"
                  title="Sign Out"
                >
                  <LogOut size={16} />
                </button>
              </div>
            )
          ) : (
            <Link
              href="/login"
              className={cn(
                "flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-[#212121] hover:bg-[#2c2c2c] text-xs text-white font-medium transition-colors",
                collapsed ? "px-1" : "px-3"
              )}
            >
              <LogIn size={14} className="text-[#A8B8A5]" />
              {!collapsed && <span>Sign In</span>}
            </Link>
          )}
        </div>
      </aside>
    </>
  );
}
