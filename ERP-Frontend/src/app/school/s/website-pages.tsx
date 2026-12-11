"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { useAction } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ErrorBanner, Field, inputCls, useLoad } from "@/components/admin/ui";
import { SITE_TEMPLATES, SchoolSite, type SiteContent, type SiteSchool, type SiteTemplate } from "@/components/school-site";
import { useSchool } from "../context";
import { day, small } from "./dash-pages";
import { okBox, primaryCls } from "./fee-pages";
import { useFlash } from "@/components/admin/toast";
import { askConfirm } from "@/components/admin/dialog";

interface Data { school: SiteSchool; site: { saved: boolean; slug: string; template: SiteTemplate; content: SiteContent; published_at: string | null; unpublished_changes: boolean } }

/** Settings > School Website: choose a template, fill in the details, preview and publish. */
export function SchoolWebsitePage() {
  const data = useLoad(() => schoolFetch<Data>("/school/website"), []);
  return (
    <div className="space-y-4">
      <ErrorBanner message={data.error} />
      {data.data ? <Editor data={data.data} reload={data.reload} /> : data.loading && <p className="py-8 text-center text-sm text-slate-400">Loading…</p>}
    </div>
  );
}

function Editor({ data, reload }: { data: Data; reload: () => void }) {
  const role = useSchool().user.role;
  const canEdit = role === "InstitutionAdmin" || role === "Principal";
  const [slug, setSlug] = useState(data.site.slug);
  const [template, setTemplate] = useState<SiteTemplate>(data.site.template);
  const [content, setContent] = useState<SiteContent>(data.site.content);
  const [msg, setMsg] = useFlash("");
  const act = useAction(reload);
  const set = (key: keyof SiteContent) => (e: { target: { value: string } }) => setContent({ ...content, [key]: e.target.value });
  const setCard = (i: number, key: "title" | "text", value: string) => setContent({ ...content, highlights: content.highlights.map((h, n) => (n === i ? { ...h, [key]: value } : h)) });
  // choosing a template changes the look; its sample wording only fills what is still empty
  const choose = (key: SiteTemplate) => {
    const t = SITE_TEMPLATES.find((x) => x.key === key)!;
    setTemplate(key);
    setContent({ ...content, tagline: content.tagline || t.starter.tagline, highlights: content.highlights.length ? content.highlights : t.starter.highlights });
  };
  const store = () => schoolFetch("/school/website", json("PUT", { slug, template, content }));
  const run = async (fn: () => Promise<unknown>, done: string) => { setMsg(""); if (await act.run(fn)) setMsg(done); };
  const save = (e: FormEvent) => { e.preventDefault(); void run(store, "Saved. Publish when you are ready."); };
  const publish = () => void run(async () => { await store(); await schoolFetch("/school/website/publish", { method: "POST" }); }, "Your website is published.");
  const unpublish = async () => { if (await askConfirm("Take your website offline?")) void run(() => schoolFetch("/school/website/unpublish", { method: "POST" }), "Your website is offline."); };

  return (
    <>
      <ErrorBanner message={act.error} />
      {okBox(msg)}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        {data.site.published_at ? <Chip tone="good">Published</Chip> : <Chip tone="mute">Not published</Chip>}
        <span className="text-sm text-slate-600">{data.site.published_at ? `Since ${day(data.site.published_at.slice(0, 10))}${data.site.unpublished_changes ? " · you have changes that are not published" : ""}` : "Only you can see it until you publish."}</span>
        {data.site.published_at && <a className={`${small} ml-auto`} href={`/site/${data.site.slug}`} target="_blank" rel="noopener noreferrer">View website</a>}
        {data.site.published_at && canEdit && <button type="button" className={small} disabled={act.busy} onClick={unpublish}>Unpublish</button>}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Choose a template</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {SITE_TEMPLATES.map((t) => (
            <button key={t.key} type="button" aria-pressed={template === t.key} disabled={!canEdit} onClick={() => choose(t.key)} className={`rounded-xl border-2 p-3 text-left ${template === t.key ? "border-[#0294ce] bg-[#f3f9fd]" : "border-slate-200 bg-white hover:border-slate-400"}`}>
              <span className={`mb-2 block h-10 rounded-lg ${t.swatch}`} aria-hidden="true" />
              <b className="block text-sm text-slate-900">{t.name}</b>
              <span className="text-xs text-slate-500">{t.about}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <form onSubmit={save} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-base font-semibold text-slate-900">Your details</h2>
          <fieldset disabled={!canEdit || act.busy} className="space-y-3">
            <Field label="Web address">
              <span className="flex items-center gap-1 text-sm text-slate-500">/site/<input className={inputCls} required minLength={3} maxLength={40} pattern="[a-z0-9][a-z0-9\-]*[a-z0-9]" title="Small letters, numbers and hyphens" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} /></span>
            </Field>
            <Field label="Heading"><input className={inputCls} required maxLength={100} value={content.heading} onChange={set("heading")} /></Field>
            <Field label="Tagline"><input className={inputCls} maxLength={160} value={content.tagline} onChange={set("tagline")} /></Field>
            <Field label="About your school"><textarea className={inputCls} rows={4} maxLength={2000} value={content.about} onChange={set("about")} /></Field>
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700">Highlights</p>
              {content.highlights.map((h, i) => (
                <div key={i} className="flex flex-wrap gap-2">
                  <input aria-label={`Highlight ${i + 1} title`} className={`${inputCls} sm:max-w-[10rem]`} maxLength={60} value={h.title} onChange={(e) => setCard(i, "title", e.target.value)} />
                  <input aria-label={`Highlight ${i + 1} text`} className={`${inputCls} min-w-0 flex-1`} maxLength={300} value={h.text} onChange={(e) => setCard(i, "text", e.target.value)} />
                  <button type="button" className={small} onClick={() => setContent({ ...content, highlights: content.highlights.filter((_, n) => n !== i) })}>Remove</button>
                </div>
              ))}
              {content.highlights.length < 6 && <button type="button" className={small} onClick={() => setContent({ ...content, highlights: [...content.highlights, { title: "", text: "" }] })}>+ Add highlight</button>}
            </div>
            <Field label="Admissions"><textarea className={inputCls} rows={3} maxLength={1000} value={content.admissions} onChange={set("admissions")} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Phone"><input className={inputCls} maxLength={30} value={content.phone} onChange={set("phone")} /></Field>
              <Field label="Email"><input className={inputCls} type="email" maxLength={120} value={content.email} onChange={set("email")} /></Field>
            </div>
            <Field label="Address"><input className={inputCls} maxLength={300} value={content.address} onChange={set("address")} /></Field>
            <Field label="Map link"><input className={inputCls} type="url" maxLength={500} placeholder="https://" value={content.map_link} onChange={set("map_link")} /></Field>
          </fieldset>
          {canEdit ? (
            <div className="flex justify-end gap-2 pt-1">
              <button type="submit" className={small} disabled={act.busy}>Save draft</button>
              <button type="button" className={primaryCls} disabled={act.busy || !content.heading.trim()} onClick={publish}>Publish</button>
            </div>
          ) : <p className="text-sm text-slate-500">Only the School Admin or Principal can change the website.</p>}
        </form>

        <section aria-label="Preview" className="overflow-hidden rounded-2xl border border-slate-200 bg-white xl:sticky xl:top-20">
          <p className="border-b border-slate-100 px-4 py-2 text-xs font-bold uppercase tracking-wide text-slate-500">Preview</p>
          <div className="max-h-[70vh] overflow-y-auto"><SchoolSite school={data.school} template={template} content={content} /></div>
        </section>
      </div>
    </>
  );
}
