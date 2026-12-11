"use client";

import { PortalLoader } from "@/components/admin/portal-loader";
import { SideLink } from "@/components/admin/side-link";
import { MenuIcon } from "@/components/admin/menu-icon";
import Link from "next/link";
import { usePoll } from "@/lib/use-poll";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useScrollActive } from "@/components/admin/use-scroll-active";
import { useDragWidth } from "@/components/admin/use-drag-width";
import { CategoryPage, useRoleCategory } from "@/components/admin/role-category";
import { CircleHelp, Menu, X, Briefcase, ChartColumn, ChevronDown, ClipboardCheck, FileText, GraduationCap, IndianRupee, Landmark, LayoutDashboard, MessageSquare, Settings2, SquareCheckBig, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Assist } from "@/components/admin/assist";
import { ReportHost } from "@/components/admin/report-host";
import { RecordPage } from "@/components/admin/quick-actions";
import { MENU, NEEDS, sectionHref } from "./m/menu-config";
import { supabase } from "@/lib/supabase/client";
import { fetchServerUser, homePathFor, type ServerUser } from "@/lib/api";
import { schoolFetch } from "@/lib/school-api";
import { SchoolContext } from "../school/context";
import { UserMenu } from "./user-menu";
import { AdmissionsContext } from "./context";
import { Breadcrumb, AdmissionsSearch, AdmissionsBell } from "./topbar";
import { SidebarBrand } from "@/components/admin/sidebar-brand";
import { WelcomeBoard } from "@/components/admin/welcome-board";
import { AdmissionsQuickActionsButton } from "./m/quick";

const ICONS: Record<string, LucideIcon> = { help: CircleHelp, dashboard: LayoutDashboard, mywork: Briefcase, enquiries: Landmark, leads: MessageSquare, applications: FileText, "online-application": FileText, verification: SquareCheckBig, "test-interview": ClipboardCheck, approval: SquareCheckBig, "fee-assignment": IndianRupee, registration: UserRound, "class-allocation": GraduationCap, "portal-accounts": Settings2, confirmation: MessageSquare, reports: ChartColumn };

export default function AdmissionsLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const category = useRoleCategory("admissions", MENU);
  useScrollActive(pathname);
  const [user, setUser] = useState<ServerUser | null>(null);
  const [school, setSchool] = useState<{ name: string; code: string; logo?: string | null } | null>(null);
  const [line, setLine] = useState("Admissions Head");
  const [badges, setBadges] = useState({ approvals: 0, unread: 0 });
  const [error, setError] = useState("");
  const [assistOpen, setAssistOpen] = useState(false);
  const [pick, setPick] = useState<{ at: string; key: string | null } | null>(null); // one module is open at a time
  const [navOpen, setNavOpen] = useState(false);
  const [slim, setSlim] = useState(() => { try { return typeof window !== "undefined" && localStorage.getItem("school-sidebar") === "slim"; } catch { return false; } });
  const [fly, setFly] = useState<{ key: string; top: number } | null>(null);
  useEffect(() => {
    if (!fly) return;
    const away = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest("[data-fly]")) setFly(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setFly(null); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [fly]);
  const setSlimTo = (n: boolean) => { setSlim(n); setFly(null); try { localStorage.setItem("school-sidebar", n ? "slim" : "wide"); } catch { /* storage unavailable */ } };
  const toggleSlim = () => setSlimTo(!slim);
  const { w: sbW, begin: beginSb, reset: resetSb } = useDragWidth("school-sidebar-w", 256, 220, 420, "right", (raw) => { if ((raw < 150) !== slim) setSlimTo(raw < 150); });

  const refreshBadges = useCallback(() => {
    schoolFetch<{ line: string; badges: { approvals: number; unread: number } }>("/admissions/me").then((r) => { setBadges(r.badges); setLine(r.line); }, () => undefined);
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return router.replace("/login");
      try {
        const me = await fetchServerUser(data.session.access_token);
        if (!live) return;
        if (me.mustChangePassword) return router.replace("/change-password");
        if (homePathFor(me) !== "/admissions") return router.replace(homePathFor(me));
        const body = await schoolFetch<{ institution: { name: string; code: string; logo?: string | null } }>("/institution");
        if (!live) return;
        setSchool({ name: body.institution.name, code: body.institution.code, logo: body.institution.logo ?? null });
        setUser(me);
        refreshBadges();
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : "Access check failed.");
      }
    })();
    return () => { live = false; };
  }, [router, refreshBadges]);
  usePoll(refreshBadges, 120_000);
  const [epoch, setEpoch] = useState(0); // the assistant changed data: the open page is drawn again so it reloads
  useEffect(() => { const again = () => { refreshBadges(); setEpoch((n) => n + 1); }; window.addEventListener("assist-changed", again); return () => window.removeEventListener("assist-changed", again); }, [refreshBadges]);

  const ctx = useMemo(() => (user && school ? { user, school, line, badges, refreshBadges, hasModule: (m: string) => (user.modules ?? []).includes(m), can: (p: string) => (user.permissions ?? []).includes(p) } : null), [user, school, line, badges, refreshBadges]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-sm text-center">
          <p className="mb-4 text-sm text-rose-700">{error}</p>
          <button type="button" onClick={() => window.location.reload()} className="mr-4 rounded-xl bg-mca-blue px-4 py-2 text-sm font-semibold text-white">Try again</button>
          <Link href="/login" className="text-sm font-semibold text-mca-blue">Back to sign in</Link>
        </div>
      </div>
    );
  }
  if (!ctx) return <PortalLoader />;

  // the portal is the Admissions module: without it in the school's plan there is nothing to open
  if (!ctx.hasModule("admissions") && !ctx.hasModule("online_admissions")) return <div className="flex min-h-screen items-center justify-center p-6"><p className="max-w-sm text-center text-sm text-slate-700">Admissions is not part of your school&apos;s plan. Ask your administrator to add the module.</p></div>;
  const modules = Object.entries(MENU).filter(([k]) => !NEEDS[k] || NEEDS[k].some((m) => ctx.hasModule(m)))
    .map(([k, m]): [string, (typeof MENU)[string]] => [k, { ...m, sections: m.sections.filter((x) => category.show(k, x.key)) }]).filter(([, m]) => m.sections.length > 0);
  const shownMenu: typeof MENU = Object.fromEntries(modules);
  return (
    <AdmissionsContext.Provider value={ctx}>
      <SchoolContext.Provider value={ctx}>
        <div className="min-h-screen bg-mca-cloud lg:flex">
          <aside id="portal-sidebar" aria-label="Main" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setNavOpen(false); }} style={{ "--sbw": `${sbW}px` } as CSSProperties} className={`fixed inset-y-0 left-0 z-50 flex w-[min(280px,86vw)] flex-col bg-[#dceff9] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${slim ? "lg:w-[68px]" : "lg:w-[var(--sbw)]"} ${navOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"}`}>
            <button type="button" aria-label="Close menu" className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-600 hover:bg-white/60 lg:hidden" onClick={() => setNavOpen(false)}><X className="size-5" aria-hidden="true" /></button>
            <div role="separator" aria-orientation="vertical" aria-label="Resize sidebar" title="Drag to resize" onPointerDown={beginSb} onDoubleClick={resetSb} className="absolute inset-y-0 -right-1 z-20 hidden w-2 cursor-col-resize hover:bg-[#0294CE]/30 lg:block" />
            <div className={`px-5 pb-3 pt-5 ${slim ? "lg:px-4" : ""}`}>
              <SidebarBrand logo={ctx.school.logo} name={ctx.school.name} slim={slim} onToggle={toggleSlim} />
              <p className={`mt-2 truncate text-[13px] font-semibold text-slate-900 ${slim ? "lg:hidden" : ""}`}>{ctx.school.name}</p>
              <p className={`text-[11px] font-medium uppercase tracking-wide text-[#026f9b] ${slim ? "lg:hidden" : ""}`}>Admissions</p>
            </div>
            <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {modules.map(([key, mod], idx, all) => {
                const inside = key === "dashboard" ? pathname === "/admissions" || pathname.startsWith("/admissions/dashboard") : pathname.startsWith(`/admissions/${key}`);
                const ModIcon = ICONS[key] ?? LayoutDashboard;
                const open = pick && pick.at === (pathname.split("/")[2] ?? "") ? pick.key === key : inside;
                const heading = idx === 0 || all[idx - 1][1].group !== mod.group ? mod.group : "";
                const badge = key === "approval" ? ctx.badges.approvals : 0;
                return (
                  <div key={key}>
                    {heading && <p className={`mb-0.5 mt-2.5 px-2 py-1.5 rounded-lg bg-gradient-to-r from-[#0294ce]/25 via-[#0294ce]/10 to-transparent text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#026f9b] ${slim ? "lg:hidden" : ""}`}>{heading === "Overview" ? "Home" : heading}</p>}
                    <button type="button" aria-expanded={open} title={mod.label} onClick={(e) => { if (slim && window.matchMedia("(min-width: 1024px)").matches) { const r = e.currentTarget.getBoundingClientRect(); setFly(fly?.key === key ? null : { key, top: r.top }); return; } setPick({ at: pathname.split("/")[2] ?? "", key: open ? null : key }); }}
                      className={`flex w-full items-center gap-3 rounded-full px-3 py-2 text-left text-[13.5px] ${slim ? "lg:justify-center lg:px-0" : ""} ${inside ? "font-bold text-slate-900" : "font-medium text-slate-800 hover:bg-white/50"}`}>
                      <ModIcon className="size-[18px] shrink-0" aria-hidden="true" />
                      <span className={`flex-1 ${slim ? "lg:hidden" : ""}`}>{mod.label}</span>
                      {badge > 0 && <span className={`grid min-w-[18px] place-items-center rounded-full bg-white px-1 text-[11px] font-bold leading-[18px] text-[#e53a35] ${slim ? "lg:hidden" : ""}`}>{badge}</span>}
                      <ChevronDown className={`size-3.5 opacity-70 transition-transform ${slim ? "lg:hidden" : ""} ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                    </button>
                    {open && (
                      <div className={`ml-[19px] mt-0.5 flex flex-col gap-px border-l-2 border-[#026f9b]/25 pl-2.5 ${slim ? "lg:hidden" : ""}`}>
                        {mod.sections.filter((sec) => !NEEDS[`${key}/${sec.key}`] || NEEDS[`${key}/${sec.key}`].some((m) => ctx.hasModule(m))).map((sec) => {
                          const href = sectionHref(key, sec.key);
                          const on = pathname === href || (key === "dashboard" && sec.key === "admissions-dashboard" && pathname === "/admissions");
                          return <SideLink key={sec.key} href={href} aria-current={on ? "page" : undefined} className={`rounded-full px-3 py-1.5 text-[13px] ${on ? "bg-white font-bold text-slate-900 shadow-sm" : "text-slate-800 hover:bg-white/50"}`}><MenuIcon label={sec.label} />{sec.label}</SideLink>;
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
            {slim && fly && shownMenu[fly.key] && (
              <div data-fly="" role="menu" aria-label={shownMenu[fly.key].label} style={{ top: Math.min(fly.top, (typeof window !== "undefined" ? window.innerHeight : 800) - 60 - shownMenu[fly.key].sections.length * 34) }} className="fixed left-[72px] z-40 max-h-[80vh] min-w-[200px] overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                <p className="px-4 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wide text-[#026f9b]">{shownMenu[fly.key].label}</p>
                {shownMenu[fly.key].sections.map((sec) => { const href = sectionHref(fly.key, sec.key); return <SideLink key={sec.key} role="menuitem" href={href} onClick={() => setFly(null)} aria-current={pathname === href ? "page" : undefined} className={`block px-4 py-1.5 text-[13px] hover:bg-slate-50 ${pathname === href ? "font-bold text-slate-900" : "text-slate-800"}`}><MenuIcon label={sec.label} />{sec.label}</SideLink>; })}
              </div>
            )}
          </aside>
          {navOpen && <div className="fixed inset-0 z-40 bg-black/35 lg:hidden" onClick={() => setNavOpen(false)} aria-hidden="true" />}
          <div className={`min-w-0 flex-1 ${assistOpen ? "lg:pr-[var(--assist-w,460px)]" : ""}`}>
            <header className="sticky top-0 z-30 flex items-center justify-end gap-3 border-b border-slate-200 bg-[#f3f5f7]/90 px-4 py-3 backdrop-blur sm:px-6">
              <button type="button" aria-label="Open menu" aria-controls="portal-sidebar" aria-expanded={navOpen} className="mr-auto rounded-lg border border-slate-200 bg-white p-2 text-slate-700 sm:mr-0 lg:hidden" onClick={() => setNavOpen(true)}><Menu className="size-4" aria-hidden="true" /></button>
              <Breadcrumb />
              <AdmissionsQuickActionsButton />
              <AdmissionsSearch modules={modules} />
              {ctx.hasModule("school_assistant") && <Assist scope="admissions" push inline onOpenChange={setAssistOpen} nav={{ menu: Object.fromEntries(modules), href: sectionHref }} guide={modules.map(([k, m]) => `${m.label}\n${m.sections.map((s) => `  ${s.label} (${sectionHref(k, s.key)}): ${s.pages.map((p) => p.title).join("; ")}`).join("\n")}`).join("\n").slice(0, 5800)} />}
              <AdmissionsBell />
              <UserMenu name={ctx.user.fullName ?? ctx.user.email} email={ctx.user.email} role={ctx.line} />
            </header>
            {(pathname === "/admissions" || pathname === "/admissions/dashboard/admissions-dashboard") && <WelcomeBoard name={ctx.user.fullName ?? ctx.user.email} school={ctx.school.name} />}
            <main key={epoch} className="w-full p-6"><CategoryPage category={category}>{children}</CategoryPage></main>
          </div>
        </div>
        <RecordPage portal="admissions" home="/admissions" />
      <ReportHost />
      </SchoolContext.Provider>
    </AdmissionsContext.Provider>
  );
}
