"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { LucideIcon } from "lucide-react";

interface NavItemProps {
  href: string;
  icon: LucideIcon | React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  badge?: string;
  collapsed?: boolean;
  onClick?: () => void;
}

export function NavItem({
  href,
  icon: Icon,
  label,
  badge,
  collapsed = false,
  onClick,
}: NavItemProps) {
  const pathname = usePathname();
  const isActive = pathname === href || (href !== "/" && pathname.startsWith(href));

  const content = (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-all duration-150 outline-none select-none group",
        isActive
          ? "bg-[#212121] text-white font-medium shadow-xs"
          : "text-[#b4b4b4] hover:text-white hover:bg-[#212121]/70",
        collapsed && "justify-center px-0 w-full h-10"
      )}
      aria-current={isActive ? "page" : undefined}
    >
      <Icon
        size={18}
        className={cn(
          "flex-shrink-0 transition-colors",
          isActive ? "text-white" : "text-[#9e9e9e] group-hover:text-white"
        )}
      />
      {!collapsed && (
        <div className="flex items-center justify-between flex-1 min-w-0">
          <span className="truncate whitespace-nowrap leading-none">
            {label}
          </span>
          {badge && (
            <span className="text-[10px] uppercase font-semibold tracking-wider px-1.5 py-0.5 rounded-full bg-white/10 text-[#a0a0a0] font-mono shrink-0 scale-90">
              {badge}
            </span>
          )}
        </div>
      )}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger render={<div className="w-full" />}>
          {content}
        </TooltipTrigger>
        <TooltipContent
          side="right"
          className="text-xs bg-[#212121] border border-white/10 text-white font-sans px-2.5 py-1 rounded-lg shadow-xl"
        >
          {label}
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}
