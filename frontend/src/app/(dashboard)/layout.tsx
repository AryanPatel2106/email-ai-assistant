"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { SidebarContent } from "@/components/layout/sidebar-content";
import { Topbar } from "@/components/layout/topbar";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useAuthStore } from "@/stores/authStore";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isAuthReady = useAuthStore((state) => state.isAuthReady);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (isAuthReady && !user) {
      router.replace("/login");
    }
  }, [isAuthReady, user, router]);

  const isAuthorized = isAuthReady && Boolean(user);

  return (
    <div className="relative flex min-h-screen bg-white">
      {!isAuthorized && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#F8FAFC]">
          <p className="text-sm text-[#6B7280]">Loading workspace...</p>
        </div>
      )}

      <aside className="hidden w-60 shrink-0 border-r border-[#EAEAEA] lg:block">
        <SidebarContent />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-60 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 bg-[#FBFBFA] p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
