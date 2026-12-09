"use client";

import { notFound, useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { TabBar } from "@/components/admin/dash";
import { PageHeader } from "@/components/admin/ui";
import { HeadSlot } from "../../teacher/t/head";
import { MENU, type MenuPage } from "./menu-config";
import { renderPage } from "./registry";
import { useManagement } from "../context";

/** One submenu of the Management sidebar: the heading line, the page's own title, its tabs, and the screen. */
export function SectionView({ module, section }: { module: string; section: string }) {
  const mod = MENU[module];
  const sec = mod?.sections.find((s) => s.key === section);
  const { me } = useManagement();
  if (!mod || !sec) notFound();
  if (module !== "help" && !me.pages.includes(`${module}/${section}`)) return <p className="rounded-2xl border border-[#f1d9a6] bg-[#fff8e6] px-4 py-3 text-[13px] text-slate-800">{sec.label} is not part of your role. The Chairman sets what each role can see under Education Group › Policies and Access.</p>;
  return <Suspense fallback={null}><Body key={`${module}/${section}`} module={module} moduleLabel={mod.label} sectionKey={sec.key} sectionLabel={sec.label} pages={sec.pages} /></Suspense>;
}

function Body({ module, moduleLabel, sectionKey, sectionLabel, pages }: { module: string; moduleLabel: string; sectionKey: string; sectionLabel: string; pages: MenuPage[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const wanted = params.get("tab");
  const page = pages.find((p) => p.key === wanted) ?? pages[0]; // follows the address, so links can switch tabs on the same page
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const setTab = (t: string) => router.replace(`/management/${module}/${sectionKey}?tab=${t}`, { scroll: false });
  return (
    <HeadSlot.Provider value={slot}>
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#026f9b]">{moduleLabel} · {sectionLabel}</p>
      <div ref={setSlot} />
      {/* a page with no subtitle here (the calendar, the group dashboard) draws its heading itself */}
      {page.subtitle && <PageHeader title={page.heading ?? page.title} subtitle={page.subtitle} />}
      {pages.length > 1 && <TabBar value={page.key} onChange={setTab} tabs={pages.map((p) => [p.key, p.title] as [string, string])} />}
      {renderPage(module, sectionKey, page.key)}
    </HeadSlot.Provider>
  );
}

/** The route of /management/<module>/<section>. */
export default function SectionRoute() {
  const { module, section } = useParams<{ module: string; section: string }>();
  return <SectionView module={module} section={section} />;
}
