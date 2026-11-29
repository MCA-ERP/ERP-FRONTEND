"use client";

import { createContext, useContext } from "react";
import type { ServerUser } from "@/lib/api";

export interface SchoolContextValue {
  user: ServerUser;
  school: { name: string; code: string };
  can: (permission: string) => boolean;
  hasModule: (code: string) => boolean;
  /** The "module/section" pages of the person's role categories (School portal only); null or absent when in none. */
  pages?: string[] | null;
}

export const SchoolContext = createContext<SchoolContextValue | null>(null);

export function useSchool(): SchoolContextValue {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error("useSchool must be used inside the school layout.");
  return ctx;
}
