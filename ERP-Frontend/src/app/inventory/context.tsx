"use client";

import { createContext, useContext } from "react";
import type { ServerUser } from "@/lib/api";

export interface StoreContextValue {
  user: ServerUser;
  school: { name: string; code: string; logo?: string | null };
  /** The line under the name: the designation, or "Store & Assets In-charge". */
  line: string;
  hasModule: (code: string) => boolean;
  can: (permission: string) => boolean;
  /** The count on Stock (low or out of stock) and on the bell; reload after a change. */
  badges: { low: number; unread: number };
  refreshBadges: () => void;
}

export const StoreContext = createContext<StoreContextValue | null>(null);

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside the Inventory layout.");
  return ctx;
}
