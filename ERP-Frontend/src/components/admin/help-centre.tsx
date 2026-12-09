"use client";

import { useState } from "react";
import { json, qs } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { TabBar } from "@/components/admin/dash";
import { Badge, Card, ErrorBanner, PageHeader, inputCls, useDebounced, useLoad } from "@/components/admin/ui";

interface Item { id: string; type: "article" | "faq" | "tutorial"; title: string; category: string | null; body: string; video_url: string | null; helpful_yes: number; helpful_no: number }
type Kind = Item["type"];

/** The Help Centre of every portal. The server sends only the articles written for the person's own kind of account. */
export function HelpCentre({ subtitle = "Guides, answers and videos." }: { subtitle?: string }) {
  const [tab, setTab] = useState<Kind>("article");
  return (
    <>
      <PageHeader title="Help centre" subtitle={subtitle} />
      <TabBar value={tab} onChange={setTab} tabs={[["article", "Articles"], ["faq", "FAQs"], ["tutorial", "Tutorials"]]} />
      <Articles type={tab} key={tab} />
    </>
  );
}

/** One kind of help article, with search. */
export function Articles({ type }: { type: "article" | "faq" | "tutorial" }) {
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const { data, error, loading } = useLoad(() => schoolFetch<{ items: Item[] }>(`/help/articles${qs({ type, search: q })}`), [type, q]);
  const [open, setOpen] = useState<string | null>(null);
  const [voted, setVoted] = useState<Set<string>>(new Set());

  const toggle = (it: Item) => {
    const next = open === it.id ? null : it.id;
    setOpen(next);
    if (next) void schoolFetch(`/help/articles/${it.id}/view`, { method: "POST" }).catch(() => undefined);
  };
  const vote = (it: Item, helpful: boolean) => {
    setVoted((v) => new Set(v).add(it.id));
    void schoolFetch(`/help/articles/${it.id}/vote`, json("POST", { helpful })).catch(() => undefined);
  };

  return (
    <>
      <input className={`${inputCls} mb-4 max-w-md`} placeholder="Search…" aria-label="Search the help centre" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ErrorBanner message={error} />
      <Card>
        <ul className="divide-y divide-slate-100">
          {!data?.items.length && <li className="px-5 py-8 text-center text-sm text-slate-400">{loading ? "Loading…" : q ? "Nothing matches your search." : "Nothing here yet."}</li>}
          {data?.items.map((it) => (
            <li key={it.id}>
              <button type="button" aria-expanded={open === it.id} className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-slate-50" onClick={() => toggle(it)}>
                <span><span className="font-semibold text-slate-900">{it.title}</span>{it.category && <span className="ml-2"><Badge tone="gray">{it.category}</Badge></span>}</span>
                <span className="text-slate-400" aria-hidden="true">{open === it.id ? "−" : "+"}</span>
              </button>
              {open === it.id && (
                <div className="space-y-3 px-5 pb-4">
                  {it.video_url && <a href={it.video_url} target="_blank" rel="noopener noreferrer" className="inline-block rounded-xl bg-mca-blue-sky px-3 py-1.5 text-sm font-semibold text-mca-blue-dark">▶ Watch the video</a>}
                  <p className="whitespace-pre-wrap text-sm text-slate-700">{it.body}</p>
                  {voted.has(it.id) ? <p className="text-xs text-slate-500">Thanks for letting us know.</p> : (
                    <p className="text-xs text-slate-500">Was this helpful? <button type="button" className="ml-2 font-semibold text-mca-blue" onClick={() => vote(it, true)}>Yes</button> <button type="button" className="ml-2 font-semibold text-mca-blue" onClick={() => vote(it, false)}>No</button></p>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
