/**
 * lib/history.ts
 * LocalStorage-backed analysis history (max 50 entries).
 */

import type { AnalysisResult } from "./api";

const HISTORY_KEY = "froth_history";
const MAX_ENTRIES = 50;

export function saveAnalysis(result: AnalysisResult): void {
  if (typeof window === "undefined") return;
  try {
    const existing = getHistory();
    const updated = [result, ...existing].slice(0, MAX_ENTRIES);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Quota exceeded — silently drop oldest
    try {
      const existing = getHistory().slice(0, MAX_ENTRIES - 2);
      localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify([result, ...existing])
      );
    } catch {
      /* ignore */
    }
  }
}

export function getHistory(): AnalysisResult[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as AnalysisResult[];
  } catch {
    return [];
  }
}

export function clearHistory(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(HISTORY_KEY);
}
