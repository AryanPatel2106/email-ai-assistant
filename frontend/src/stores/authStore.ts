"use client";

import { create } from "zustand";
import type { User } from "@/types/auth";

type AuthState = {
  user: User | null;
  accessToken: string | null;
  isAuthReady: boolean;
  setAuth: (user: User, accessToken: string) => void;
  setAccessToken: (accessToken: string) => void;
  clearAuth: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isAuthReady: false,

  setAuth: (user, accessToken) =>
    set({
      user,
      accessToken,
      isAuthReady: true,
    }),

  setAccessToken: (accessToken) => set({ accessToken }),

  clearAuth: () =>
    set({
      user: null,
      accessToken: null,
      isAuthReady: true,
    }),
}));
