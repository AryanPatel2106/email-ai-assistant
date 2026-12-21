"use client";

import { create } from "zustand";

type PriorityFilter = "all" | "high" | "medium" | "low";
type SummaryScope = "single" | "thread";

type UiState = {
  activeCategory: string | null;
  priorityFilter: PriorityFilter;
  unreadOnly: boolean;
  summaryScope: SummaryScope;
  selectedEmailId: string | null;
  setActiveCategory: (category: string | null) => void;
  setPriorityFilter: (priority: PriorityFilter) => void;
  setUnreadOnly: (unreadOnly: boolean) => void;
  setSummaryScope: (scope: SummaryScope) => void;
  setSelectedEmailId: (emailId: string | null) => void;
};

export const useUiStore = create<UiState>((set) => ({
  activeCategory: null,
  priorityFilter: "all",
  unreadOnly: false,
  summaryScope: "thread",
  selectedEmailId: null,

  setActiveCategory: (activeCategory) => set({ activeCategory }),
  setPriorityFilter: (priorityFilter) => set({ priorityFilter }),
  setUnreadOnly: (unreadOnly) => set({ unreadOnly }),
  setSummaryScope: (summaryScope) => set({ summaryScope }),
  setSelectedEmailId: (selectedEmailId) => set({ selectedEmailId }),
}));
