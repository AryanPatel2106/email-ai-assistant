"use client";

import { create } from "zustand";

type SelectionState = {
  selectedIds: string[];
  toggleId: (id: string) => void;
  selectAll: (ids: string[]) => void;
  clearSelection: () => void;
};

export const useSelectionStore = create<SelectionState>((set) => ({
  selectedIds: [],

  toggleId: (id) =>
    set((state) => {
      const exists = state.selectedIds.includes(id);
      if (exists) {
        return {
          selectedIds: state.selectedIds.filter((item) => item !== id),
        };
      }
      return {
        selectedIds: [...state.selectedIds, id],
      };
    }),

  selectAll: (ids) => set({ selectedIds: ids }),

  clearSelection: () => set({ selectedIds: [] }),
}));
