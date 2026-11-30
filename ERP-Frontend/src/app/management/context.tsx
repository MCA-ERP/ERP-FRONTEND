"use client";

import { createContext, useContext } from "react";
import type { ServerUser } from "@/lib/api";

export interface Branch { id: string; label: string; name: string; branch: string; institution: string; code: string; kind: "School" | "College" }
export interface ManagementMe {
  name: string;
  /** The line under the name: "Chairman". */
  title: string;
  group: string;
  branches: Branch[];
  /** Schools linked to the group that are not counted, and why. */
  excluded: { name: string; reason: string }[];
  modules: string[];
  /** The pages (module/section) this login's role may open, and the changes it may make. */
  pages: string[];
  writes: string[];
  /** Whether the login sees the whole group. */
  whole: boolean;
  badges: { action: number; unread: number };
}
export interface ManagementContextValue { user: ServerUser; me: ManagementMe; refresh: () => void }

export const ManagementContext = createContext<ManagementContextValue | null>(null);

export function useManagement(): ManagementContextValue {
  const ctx = useContext(ManagementContext);
  if (!ctx) throw new Error("useManagement must be used inside the Management layout.");
  return ctx;
}
