"use client";

import { createContext, useContext } from "react";
import type { ServerUser } from "@/lib/api";

export interface HostelContextValue {
  user: ServerUser;
  school: { name: string; code: string; logo?: string | null };
  /** The line under the name: the designation, or "Hostel Warden". */
  line: string;
  hasModule: (code: string) => boolean;
  can: (permission: string) => boolean;
  /** The count on Complaints (not taken up or past their date) and on the bell; reload after a change. */
  badges: { complaints: number; unread: number };
  refreshBadges: () => void;
}

export const HostelContext = createContext<HostelContextValue | null>(null);

export function useHostel(): HostelContextValue {
  const ctx = useContext(HostelContext);
  if (!ctx) throw new Error("useHostel must be used inside the Hostel layout.");
  return ctx;
}
