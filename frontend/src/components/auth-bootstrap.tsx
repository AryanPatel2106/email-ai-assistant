"use client";

import { useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";
import type { User } from "@/types/auth";

export function AuthBootstrap() {
  useEffect(() => {
    async function restoreSession() {
      try {
        const refreshData = await apiFetch<{ access_token: string }>(
          "/auth/refresh",
          { method: "POST" },
        );
        const meData = await apiFetch<{ user: User }>("/auth/me", {
          token: refreshData.access_token,
        });
        useAuthStore
          .getState()
          .setAuth(meData.user, refreshData.access_token);
      } catch {
        useAuthStore.getState().clearAuth();
      }
    }

    restoreSession();
  }, []);

  return null;
}
