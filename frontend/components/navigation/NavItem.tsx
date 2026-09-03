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
  collapsed?: boolean;
  onClick?: () => void;
}

export function NavItem({
  href,
  icon: Icon,
  label,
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
        "flex items-center gap-2.5 px-2.5 py-2 rounded-[2px] text-xs transition-colors duration-150 outline-none select-none group",
        isActive
          ? "bg-[#1D2023] text-[#D7D9D9] font-medium border border-[#303438]"
          : "text-[#92979A] hover:text-[#D7D9D9] hover:bg-[#17191C] border border-transparent",
        collapsed && "justify-center px-0 w-full"
      )}
      aria-current={isActive ? "page" : undefined}
    >
      <Icon
        size={14}
        className={cn(
          "flex-shrink-0 transition-colors",
          isActive ? "text-[#A8B8A5]" : "text-[#696E71] group-hover:text-[#92979A]"
        )}
      />
      {!collapsed && (
        <span className="truncate whitespace-nowrap text-xs leading-none">
          {label}
        </span>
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
          className="text-xs bg-[#17191C] border-[#303438] text-[#D7D9D9] font-sans px-2.5 py-1"
        >
          {label}
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}

