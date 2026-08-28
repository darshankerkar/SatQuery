"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { LucideIcon } from "lucide-react";

interface NavItemProps {
  href: string;
  icon: LucideIcon;
  label: string;
  collapsed?: boolean;
}

export function NavItem({ href, icon: Icon, label, collapsed = false }: NavItemProps) {
  const pathname = usePathname();
  const isActive = pathname === href || (href !== "/" && pathname.startsWith(href));

  const content = (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2 px-2 py-1.5 rounded-[2px] text-xs transition-colors",
        isActive
          ? "bg-[#1D2023] text-[#D7D9D9] font-medium border border-[#303438]"
          : "text-[#92979A] hover:text-[#D7D9D9] hover:bg-[#17191C]",
        collapsed && "justify-center px-1.5"
      )}
      aria-current={isActive ? "page" : undefined}
    >
      <Icon
        size={14}
        className={cn(
          "flex-shrink-0",
          isActive ? "text-[#A8B8A5]" : "text-[#696E71]"
        )}
      />
      {!collapsed && <span>{label}</span>}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger render={<div />}>{content}</TooltipTrigger>
        <TooltipContent side="right" className="text-xs bg-[#17191C] border-[#303438] text-[#D7D9D9]">
          {label}
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}
