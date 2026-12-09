"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { schoolFetch } from "@/lib/school-api";

/**
 * Role categories (School Admin > Staff Management > Roles & Permissions) in the staff portals: a person whose category
 * names pages of their portal sees those, their portal's home and their own work. Changes are refused by the server.
 */
type Menu = Record<string, { sections: { key: string; label?: string }[] }>;
/** Everyone's own pages, open whatever the category says. */
export const OWN = new Set(["my-claims", "help-desk", "help-centre", "school-calendar", "my-leave", "my-payslips", "personal-details", "my-360-feedback", "my-appraisal", "leave-application", "my-feedback", "personal-settings"]);

/** Whether a page shows: `list` is the person's pages across all portals, null when no category applies to them. */
export function categoryShows(list: string[] | null, portal: string, menu: Menu, module: string, section: string) {
  const here = list?.filter((p) => p.startsWith(`${portal}:`)) ?? [];
  if (!here.length || OWN.has(section) || (module === "dashboard" && menu.dashboard?.sections[0]?.key === section)) return true;
  return here.includes(`${portal}:${module}/${section}`);
}

export function useRoleCategory(portal: string, menu: Menu) {
  const [list, setList] = useState<string[] | null>(null);
  useEffect(() => {
    let live = true;
    schoolFetch<{ category?: string[] | null }>("/school/my-menu").then((r) => live && setList(r.category ?? null), () => undefined);
    return () => { live = false; };
  }, []);
  const show = useCallback((module: string, section: string) => categoryShows(list, portal, menu, module, section), [list, portal, menu]);
  return { portal, menu, show };
}

/** The page on screen, or a note when the person's category leaves it out (a link or an old address can still lead here). */
export function CategoryPage({ category, children }: { category: ReturnType<typeof useRoleCategory>; children: ReactNode }) {
  const [, portal, module, section] = usePathname().split("/");
  const page = portal === category.portal && module && section ? category.menu[module]?.sections.find((s) => s.key === section) : undefined;
  if (!page || category.show(module!, section!)) return <>{children}</>;
  return <p className="rounded-2xl border border-[#f1d9a6] bg-[#fff8e6] px-4 py-3 text-[13px] text-slate-800">{page.label ?? "This page"} is not part of your role category. Ask your School Admin to add it.</p>;
}
