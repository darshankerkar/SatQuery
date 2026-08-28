"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Satellite,
  Plus,
  History,
  Cpu,
  Layers,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { NavItem } from "./NavItem";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "flex flex-col h-full bg-[#101214] border-r border-[#303438] transition-all duration-150 z-30 select-none",
        collapsed ? "w-12" : "w-56"
      )}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between px-3 h-11 border-b border-[#303438] bg-[#17191C]">
        <Link
          href="/"
          className={cn(
            "flex items-center gap-2 outline-none",
            collapsed && "justify-center w-full"
          )}
        >
          <div className="flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#1D2023] border border-[#303438] text-[#A8B8A5] flex-shrink-0">
            <Satellite size={13} />
          </div>
          {!collapsed && (
            <span className="text-xs font-semibold tracking-wider uppercase text-[#D7D9D9]">
              SatQuery
            </span>
          )}
        </Link>
        {!collapsed && (
          <button
            onClick={() => setCollapsed(true)}
            className="p-1 text-[#696E71] hover:text-[#D7D9D9] hover:bg-[#1D2023] transition-colors rounded-[2px]"
            title="Collapse sidebar"
          >
            <ChevronLeft size={13} />
          </button>
        )}
      </div>

      {/* New Analysis Action */}
      <div className="p-2 border-b border-[#303438]">
        <Link
          href="/analysis"
          className={cn(
            "flex items-center justify-center gap-1.5 w-full py-1.5 px-2 rounded-[2px] bg-[#A8B8A5] text-[#101214] font-medium text-xs transition-colors hover:bg-[#7F927C]",
            collapsed && "px-0"
          )}
        >
          <Plus size={13} className="flex-shrink-0" />
          {!collapsed && <span>New Analysis</span>}
        </Link>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-1.5 py-2 space-y-3 text-xs">
        <div>
          {!collapsed && (
            <p className="px-2 pb-1 text-[10px] font-semibold text-[#696E71] uppercase tracking-wider">
              Workspace
            </p>
          )}
          <nav className="space-y-0.5">
            <NavItem
              href="/analysis"
              icon={Layers}
              label="Analysis"
              collapsed={collapsed}
            />
            <NavItem
              href="/history"
              icon={History}
              label="History"
              collapsed={collapsed}
            />
          </nav>
        </div>

        <div>
          {!collapsed && (
            <p className="px-2 pb-1 text-[10px] font-semibold text-[#696E71] uppercase tracking-wider">
              System
            </p>
          )}
          <nav className="space-y-0.5">
            <NavItem
              href="/models"
              icon={Cpu}
              label="Models & Pipeline"
              collapsed={collapsed}
            />
          </nav>
        </div>
      </div>

      {/* Footer Status */}
      <div className="flex items-center justify-between px-3 py-2 border-t border-[#303438] bg-[#17191C] text-[10px] text-[#696E71]">
        {!collapsed ? (
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7E9A72]" />
              <span className="text-[#92979A]">Ready</span>
            </div>
            <span>v1.0</span>
          </div>
        ) : (
          <button
            onClick={() => setCollapsed(false)}
            className="w-full flex items-center justify-center text-[#696E71] hover:text-[#D7D9D9]"
            title="Expand sidebar"
          >
            <ChevronRight size={13} />
          </button>
        )}
      </div>
    </aside>
  );
}
