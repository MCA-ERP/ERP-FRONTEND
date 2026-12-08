"use client";

import { useState } from "react";

/**
 * What the bell still shows. A critical or warning alert stays until its cause is dealt with; an information notice
 * leaves once it has been opened, and comes back only if what it says changes. Kept in this browser.
 */
export function useSeenAlerts<T extends { key: string; detail: string; severity: "critical" | "warning" | "info" }>(bell: string, alerts: T[]) {
  const store = `mca-bell-seen-${bell}`;
  const [seen, setSeen] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try { return JSON.parse(window.localStorage.getItem(store) ?? "[]") as string[]; } catch { return []; }
  });
  const mark = (a: T) => `${a.key}|${a.detail}`;
  const open = (a: T) => {
    if (a.severity !== "info") return;
    const next = [...seen.filter((x) => x !== mark(a)), mark(a)].slice(-100);
    setSeen(next);
    try { window.localStorage.setItem(store, JSON.stringify(next)); } catch { /* private window: it stays for this visit */ }
  };
  return { shown: alerts.filter((a) => a.severity !== "info" || !seen.includes(mark(a))), open };
}
