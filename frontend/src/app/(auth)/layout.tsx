"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuthStore } from "@/stores/authStore";

export default function AuthLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isAuthReady = useAuthStore((state) => state.isAuthReady);

  useEffect(() => {
    if (isAuthReady && user) {
      router.replace("/inbox");
    }
  }, [isAuthReady, user, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
      {children}
    </main>
  );
}
