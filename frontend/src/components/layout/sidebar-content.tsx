"use client";

import {
  BarChart2,
  CheckSquare,
  Inbox,
  Mail,
  Plus,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const NAV_ITEMS = [
  { label: "Inbox", href: "/inbox", icon: Inbox },
  { label: "Tasks & Events", href: "/tasks", icon: CheckSquare },
  { label: "AI Search", href: "/search", icon: Search },
  { label: "Smart Cleanup", href: "/cleanup", icon: Trash2 },
  { label: "Analytics", href: "/analytics", icon: BarChart2 },
  { label: "Settings", href: "/settings", icon: Settings },
];

const DEFAULT_CATEGORIES = [
  { name: "Career", color: "#2563EB" },
  { name: "Education", color: "#7C3AED" },
  { name: "Work", color: "#0D9488" },
  { name: "Finance", color: "#16A34A" },
  { name: "Promotions", color: "#EA580C" },
  { name: "Social", color: "#DB2777" },
  { name: "Personal", color: "#4F46E5" },
  { name: "Security", color: "#DC2626" },
];

type SidebarContentProps = {
  onNavigate?: () => void;
};

export function SidebarContent({ onNavigate }: SidebarContentProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-[#FBFBFA] p-4">
      <div className="mb-4 flex items-center gap-2 px-2">
        <Mail className="h-5 w-5 text-[#111827]" />
        <span className="text-base font-semibold tracking-tight text-[#111827]">
          MailPilot AI
        </span>
      </div>

      <Button
        type="button"
        onClick={() => toast.info("Email composer will be added in Week 6")}
        className="mb-4 w-full justify-center gap-2 bg-[#111827] text-white hover:bg-[#1F2937]"
      >
        <Plus className="h-4 w-4" />
        Compose
      </Button>

      <nav className="space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                isActive
                  ? "bg-[#F4F4F5] font-medium text-[#111827]"
                  : "text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <Separator className="my-4 bg-[#EAEAEA]" />

      <div className="flex-1 overflow-y-auto">
        <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
          Categories
        </p>
        <div className="space-y-1">
          {DEFAULT_CATEGORIES.map((category) => (
            <Link
              key={category.name}
              href={`/inbox?category=${category.name.toLowerCase()}`}
              onClick={onNavigate}
              className="flex items-center justify-between rounded-md px-3 py-1.5 text-sm text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]"
            >
              <span className="flex items-center gap-2.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: category.color }}
                />
                <span>{category.name}</span>
              </span>
              <span className="text-xs text-[#9CA3AF]">0</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
