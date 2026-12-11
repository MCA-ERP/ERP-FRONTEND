"use client";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { API_BASE, getAuthHeaders } from "@/lib/api";

/**
 * A school's own brand colour (set by the platform on the school's profile) recolours every portal its people use.
 * The shades are worked out from that one colour; schools without one keep the MCA blue.
 */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (c: number[], to: number, by: number) => c.map((x) => Math.round(x + (to - x) * by)).join(" ");
const SHADES: [string, number, number][] = [["", 0, 0], ["-sky", 255, 0.86], ["-pale", 255, 0.95], ["-line", 255, 0.76], ["-soft", 255, 0.5], ["-tint", 255, 0.25], ["-shade", 0, 0.25], ["-dark", 0, 0.5], ["-deep", 0, 0.75]];
/** The colours written straight into class names, and the shade that replaces each. */
const FIXED: [string[], string][] = [[["#0294ce", "#0294CE"], ""], [["#026f9b"], "-shade"], [["#014a67"], "-dark"], [["#dceff9"], "-sky"], [["#f3f9fd"], "-pale"], [["#c0e4f3"], "-line"], [["#41afda"], "-tint"]];
const PROPS: [string, string][] = [["bg", "background-color"], ["text", "color"], ["border", "border-color"], ["accent", "accent-color"], ["ring", "--tw-ring-color"], ["outline", "outline-color"], ["from", "--tw-gradient-from"], ["to", "--tw-gradient-to"]];
const selector = (cls: string) => `.${CSS.escape(cls)}`;

function css(hex: string): string {
  const c = rgb(hex);
  const vars = SHADES.map(([n, to, by]) => `--brand${n}:${mix(c, to, by)};`).join("");
  const rules = FIXED.flatMap(([hexes, n]) => hexes.flatMap((h) => PROPS.flatMap(([p, prop]) => {
    const colour = `rgb(var(--brand${n}))`;
    return [`${selector(`${p}-[${h}]`)}{${prop}:${colour}!important}`, `${selector(`hover:${p}-[${h}]`)}:hover{${prop}:${colour}!important}`];
  })));
  // a middle gradient colour is written into the list of stops itself
  for (const [hexes, n] of FIXED) for (const h of hexes) rules.push(`${selector(`via-[${h}]`)}{--tw-gradient-stops:var(--tw-gradient-from), rgb(var(--brand${n})), var(--tw-gradient-to)!important}`);
  return `:root{${vars}}${rules.join("")}`;
}

export interface SchoolBrand { name: string | null; logo: string | null; primary_color: string | null; favicon?: string | null }
/** The last school brand seen in this browser, so the loading screen can wear it from its first frame. */
const KEPT = "mca.brand";
const watchers = new Set<() => void>();
const kept = () => { try { return localStorage.getItem(KEPT); } catch { return null; } };
function keep(brand: SchoolBrand | null) {
  try { if (brand) localStorage.setItem(KEPT, JSON.stringify(brand)); else localStorage.removeItem(KEPT); } catch { /* storage is full or blocked: the default look stays */ }
  watchers.forEach((tell) => tell());
}
const watch = (tell: () => void) => { watchers.add(tell); return () => { watchers.delete(tell); }; };
export function useSchoolBrand(): SchoolBrand | null {
  const raw = useSyncExternalStore(watch, kept, () => null);
  return useMemo(() => { try { return raw ? (JSON.parse(raw) as SchoolBrand) : null; } catch { return null; } }, [raw]);
}

/** Someone on the platform's own side: MCA's look, and known to be so. */
const PLATFORM: SchoolBrand = { name: null, logo: null, primary_color: null };

/** Asks whose school this is and remembers it. Never holds anyone up for long, and never throws. */
export async function loadSchoolBrand(token?: string): Promise<void> {
  try {
    const headers = token ? { Authorization: `Bearer ${token}` } : await getAuthHeaders();
    const res = await fetch(`${API_BASE}/auth/brand`, { headers, signal: AbortSignal.timeout(4000) });
    if (res.ok) keep((await res.json()) as SchoolBrand);
  } catch { /* keep what is already there */ }
}

export function BrandTheme() {
  const portal = usePathname().split("/")[1] ?? "";
  const colour = useSchoolBrand()?.primary_color ?? "";

  useEffect(() => {
    // the sign-in screen forgets the last school (signing in asks again), and the platform's own pages are MCA's
    if (portal === "login") keep(null);
    else if (portal === "super-admin") keep(PLATFORM);
    else if (portal) void loadSchoolBrand();
  }, [portal]);

  // a school portal wears the school: its own favicon if it uploaded one, otherwise its logo. The Super Admin and sign-in pages keep MCA's.
  const brand = useSchoolBrand();
  const icon = brand?.favicon || brand?.logo || "";
  useEffect(() => {
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']"));
    links.forEach((l) => {
      if (!l.dataset.platform) l.dataset.platform = l.href;
      // one link per size and type is declared; a school's picture replaces all of them, as the browser may use any
      l.href = icon || l.dataset.platform;
      if (icon) { l.removeAttribute("sizes"); l.removeAttribute("type"); } 
    });
  }, [icon]);

  useEffect(() => {
    document.getElementById("brand-theme")?.remove();
    if (!/^#[0-9a-f]{6}$/i.test(colour) || colour.toLowerCase() === "#0294ce") return;
    const tag = document.createElement("style");
    tag.id = "brand-theme";
    tag.textContent = css(colour);
    document.head.appendChild(tag);
  }, [colour]);
  return null;
}
