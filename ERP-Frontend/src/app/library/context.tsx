"use client";

import { createContext, useContext } from "react";
import type { ServerUser } from "@/lib/api";

export interface LibraryContextValue {
  user: ServerUser;
  school: { name: string; code: string; logo?: string | null };
  /** The line under the name: the designation, or "Librarian". */
  line: string;
  hasModule: (code: string) => boolean;
  can: (permission: string) => boolean;
  /** The count on Return & Renew (overdue books) and on the bell; reload after a change. */
  badges: { overdue: number; unread: number };
  refreshBadges: () => void;
}

export const LibraryContext = createContext<LibraryContextValue | null>(null);

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used inside the Library layout.");
  return ctx;
}
