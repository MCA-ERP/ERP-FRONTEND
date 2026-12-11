"use client";

import { notFound, useParams, useSearchParams } from "next/navigation";
import { Suspense, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { WelcomeBoard } from "@/components/admin/welcome-board";
import { useRouter } from "next/navigation";
import { TabBar } from "@/components/admin/dash";
import { PageHeader } from "@/components/admin/ui";
import { BUILT, MENU, PAGE_CTA, PAGE_TEXT, sectionsFor } from "./menu-config";
import { useSchool } from "../context";
import { renderPage } from "./registry";
import { StudentChain } from "./student-pages2";
import { TabContext } from "./tab-context";
import { AdmissionSteps } from "./adm-steps";

const today = () => new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** One submenu of the School sidebar: its header, its pages as tabs, and the working screen. */
export function SectionView({ module, section }: { module: string; section: string }) {
  const mod = MENU[module];
  const sec = mod?.sections.find((s) => s.key === section);
  const school = useSchool();
  if (!mod || !sec || !BUILT.has(module)) notFound();
  if (!sectionsFor(module, school.hasModule).some((s) => s.key === section)) return <p className="rounded-2xl border border-[#f1d9a6] bg-[#fff8e6] px-4 py-3 text-[13px] text-slate-800">{mod.label} is not part of your school&apos;s plan. Ask your administrator to upgrade or add this module.</p>;
  if (!sectionsFor(module, school.hasModule, school.pages).some((s) => s.key === section)) return <p className="rounded-2xl border border-[#f1d9a6] bg-[#fff8e6] px-4 py-3 text-[13px] text-slate-800">{sec.label} is not part of your role category. Ask your School Admin to add it.</p>;
  return <Suspense fallback={null}><Body key={`${module}/${section}`} module={module} moduleLabel={mod.label} flow={mod.flow} sectionKey={sec.key} sectionLabel={sec.label} pages={sec.pages} /></Suspense>;
}

/** The student pages the chain at the top of a student profile steps through: the chain stays on screen on each of them. */
const CHAIN_PAGES = ["parent-guardian", "student-documents", "student-id", "student-behaviour", "student-health", "student-achievements", "student-certificates"];
function Body({ module, moduleLabel, flow, sectionKey, sectionLabel, pages }: { module: string; moduleLabel: string; flow?: string; sectionKey: string; sectionLabel: string; pages: { key: string; title: string }[] }) {
  const params = useSearchParams();
  const wanted = params.get("tab");
  const valid = pages.some((p) => p.key === wanted);
  const [tab, setOpenTab] = useState(valid ? (wanted as string) : pages[0].key);
  // a link to another tab of the page already on screen (e.g. from the bell) switches to it
  const [seen, setSeen] = useState(wanted);
  if (wanted !== seen) { setSeen(wanted); if (valid) setOpenTab(wanted as string); }
  // choosing a tab by hand drops ?tab= from the address, so the same link works again
  const setTab = (key: string) => { setOpenTab(key); if (wanted) window.history.replaceState(null, "", window.location.pathname); };
  const page = pages.find((p) => p.key === tab) ?? pages[0];
  const text = PAGE_TEXT[`${module}/${sectionKey}`]?.[page.key];
  const body = renderPage(module, sectionKey, page.key);
  const router = useRouter();
  const cta = PAGE_CTA[`${module}/${sectionKey}/${page.key}`];
  const school = useSchool();
  const home = module === "dashboard" && sectionKey === "main-dashboard";
  const top = useSyncExternalStore(() => () => undefined, () => document.getElementById("welcome-slot"), () => null);
  const title = text?.[0] ?? page.title;
  const subtitle = (text?.[1] ?? "").replace("{today}", today());
  const action = cta ? <button type="button" onClick={() => (cta.href ? router.push(cta.href) : cta.event ? window.dispatchEvent(new CustomEvent(cta.event)) : cta.print ? window.dispatchEvent(new CustomEvent("school-print")) : setTab(cta.tab))} className="rounded-full bg-[#e53a35] px-6 py-2.5 text-[15px] font-bold text-white shadow-sm hover:bg-[#ac2c28]">{cta.label}</button> : undefined;
  return (
    <>
      {home && page.key === pages[0].key && top && createPortal(<WelcomeBoard name={school.user.fullName || school.user.email.split("@")[0]} school={school.school.name} />, top)}
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#026f9b]">{moduleLabel} · {sectionLabel}</p>
      <PageHeader title={title} subtitle={subtitle} action={action} />
      {module === "students" && CHAIN_PAGES.includes(sectionKey) && params.get("studentId") && <StudentChain id={params.get("studentId") as string} current={sectionKey} />}
      {pages.length > 1 && <TabBar value={tab} onChange={setTab} tabs={pages.map((p) => [p.key, p.title] as [string, string])} />}
      {module === "admission" ? <AdmissionSteps section={sectionKey} tab={tab} /> : flow && <p className="mb-5 text-xs text-slate-500">{flow}</p>}
      <TabContext.Provider value={setTab}>{body ?? <p className="py-10 text-center text-sm text-slate-400">This page is not available yet.</p>}</TabContext.Provider>
    </>
  );
}

/** The route of /school/<module>/<section>. */
export default function SectionRoute() {
  const { module, section } = useParams<{ module: string; section: string }>();
  return <SectionView module={module} section={section} />;
}
