"use client";

import { Bell, LogOut, Menu, RefreshCw, Search, Settings } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";

type TopbarProps = {
  onOpenMobileMenu: () => void;
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const clearAuth = useAuthStore((state) => state.clearAuth);

  async function handleLogout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
    } finally {
      clearAuth();
      toast.success("Logged out");
      router.push("/login");
    }
  }

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-[#EAEAEA] bg-white px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onOpenMobileMenu}
          className="lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <Link
          href="/search"
          className="flex items-center gap-2 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 text-sm text-[#6B7280] transition-colors hover:border-[#D1D5DB] hover:text-[#111827] sm:w-72"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden truncate sm:inline">
            Search or ask AI...
          </span>
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => toast.info("Gmail sync will be connected in Week 5")}
          className="gap-2 border-[#E5E7EB] text-[#111827]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sync Now</span>
        </Button>

        <Link
          href="/tasks"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
          aria-label="Tasks and reminders"
        >
          <Bell className="h-4 w-4" />
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111827] text-xs font-medium text-white outline-none hover:bg-[#1F2937]">
            {user ? getInitials(user.name) : "U"}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 bg-white">
            <div className="px-2 py-1.5">
              <p className="text-sm font-medium text-[#111827]">{user?.name}</p>
              <p className="truncate text-xs text-[#6B7280]">{user?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/settings")}>
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-[#DC2626] focus:text-[#DC2626]"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
