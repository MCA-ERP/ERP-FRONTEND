"use client";

import { createContext, useContext } from "react";
import type { ServerUser } from "@/lib/api";

export interface HealthContextValue {
  user: ServerUser;
  school: { name: string; code: string; logo?: string | null };
  /** The line under the name: the designation, "School Nurse" or "Counsellor". */
  line: string;
  hasModule: (code: string) => boolean;
  can: (permission: string) => boolean;
  /** What the screens offer: the nurse writes clinical records, the counsellor writes counselling notes. The server checks each again. */
  allowed: { clinical: boolean; counsel: boolean };
  /** The count on Infirmary (students in the sick room) and on the bell; reload after a change. */
  badges: { sick: number; unread: number };
  refreshBadges: () => void;
}

export const HealthContext = createContext<HealthContextValue | null>(null);

export function useHealth(): HealthContextValue {
  const ctx = useContext(HealthContext);
  if (!ctx) throw new Error("useHealth must be used inside the Health layout.");
  return ctx;
}
