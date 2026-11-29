"use client";

import { createContext, useContext } from "react";
import type { ServerUser } from "@/lib/api";

export interface GateContextValue {
  user: ServerUser;
  school: { name: string; code: string; logo?: string | null };
  /** The line under the name: the designation, or "Front Office & Security". */
  line: string;
  hasModule: (code: string) => boolean;
  can: (permission: string) => boolean;
  /** The count on Visitors (inside now) and on the bell; reload after a change. */
  badges: { visitors: number; unread: number };
  refreshBadges: () => void;
}

export const GateContext = createContext<GateContextValue | null>(null);

export function useGate(): GateContextValue {
  const ctx = useContext(GateContext);
  if (!ctx) throw new Error("useGate must be used inside the Visitor & Security layout.");
  return ctx;
}
