"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, SimpleTable, useAction } from "@/components/admin/dash";
import { Chip, Tiles } from "@/components/admin/dash-ui";
import { IdCard, PhotoEditor, printIdCards } from "@/components/admin/id-card";
import type { IdSettings, IdStudent } from "@/components/admin/id-card";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head, redBtn } from "./head";
import { Loading } from "./dash-pages";
import { PillSelect, SearchBox, blueBtn, smallBtn } from "./ui";

interface Row { id: string; section_id: string; roll_no: string; name: string; registration_no: string; has_photo: boolean; generated: boolean }
interface Data { sections: { id: string; label: string }[]; items: Row[] }
interface Print { settings: IdSettings; cards: IdStudent[] }
const fetchCards = (ids: string[]) => schoolFetch<Print>(`/teacher/id-cards/print?ids=${ids.join(",")}`);

export function IdCards() {
  const { data, error, loading, reload } = useLoad(() => schoolFetch<Data>("/teacher/id-cards"), []);
  const act = useAction(reload);
  const [sec, setSec] = useState("");
  const [q, setQ] = useState("");
  const [photoFor, setPhotoFor] = useState<Row | null>(null);
  const [view, setView] = useState<Print | null>(null);
  const section = sec || data?.sections[0]?.id || "";
  const all = (data?.items ?? []).filter((r) => r.section_id === section);
  const items = all.filter((r) => !q || `${r.name} ${r.roll_no} ${r.registration_no}`.toLowerCase().includes(q.toLowerCase()));
  const ready = all.filter((r) => r.has_photo && !r.generated).map((r) => r.id);
  const made = all.filter((r) => r.generated).map((r) => r.id);
  const generate = (ids: string[]) => act.run(() => schoolFetch("/teacher/id-cards/generate", json("POST", { ids })));
  const open = (id: string) => act.run(async () => setView(await fetchCards([id])));
  const printAll = () => act.run(async () => {
    const cards: IdStudent[] = [];
    let settings: IdSettings | null = null;
    for (let i = 0; i < made.length; i += 100) { const r = await fetchCards(made.slice(i, i + 100)); settings = r.settings; cards.push(...r.cards); }
    if (settings) printIdCards(settings, cards);
  });
  return (
    <div data-report>
      <Head title="ID Cards" subtitle="Upload your class's photos, then generate and print their ID cards." action={ready.length ? <button type="button" className={redBtn} disabled={act.busy} onClick={() => void generate(ready.slice(0, 100))}>Generate {Math.min(ready.length, 100)} ready</button> : undefined} />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !data} />
      {data && !data.sections.length && <p className="rounded-2xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">ID cards are prepared by the class teacher. You are not a class teacher of any section.</p>}
      {data && !!data.sections.length && (
        <div className="space-y-5">
          {data.sections.length > 1 && <PillSelect label="Class" value={section} onChange={setSec} options={data.sections.map((s) => ({ value: s.id, label: s.label }))} />}
          <Tiles items={[{ label: "Students", value: all.length, sub: data.sections.find((s) => s.id === section)?.label ?? "" }, { label: "Photos uploaded", value: all.filter((r) => r.has_photo).length, sub: `${all.filter((r) => !r.has_photo).length} missing` }, { label: "Cards generated", value: made.length, sub: `${ready.length} ready to generate` }]} />
          <Panel title="Students" sub={`${items.length} students`} right={<button type="button" className={blueBtn} disabled={act.busy || !made.length} onClick={() => void printAll()}>Print generated cards</button>}>
            <div className="border-b border-slate-100 px-5 py-3"><SearchBox q={q} onQ={setQ} label="Search students" /></div>
            <SimpleTable head={[{ h: "Roll" }, { h: "Student name" }, { h: "Admission no." }, { h: "Photo" }, { h: "ID card" }, { h: "" }]} empty="No students in this class yet." rows={items.map((r) => [
              r.roll_no || "—", <b key="n" className="font-semibold text-slate-900">{r.name}</b>, r.registration_no,
              <Chip key="p" tone={r.has_photo ? "good" : "bad"}>{r.has_photo ? "Uploaded" : "Missing"}</Chip>,
              <Chip key="c" tone={r.generated ? "info" : "warn"}>{r.generated ? "Generated" : "Pending"}</Chip>,
              <span key="a" className="flex flex-wrap gap-1.5">
                <button type="button" className={smallBtn} onClick={() => setPhotoFor(r)}>{r.has_photo ? "Change photo" : "Upload photo"}</button>
                {!r.generated && <button type="button" className={blueBtn} disabled={act.busy || !r.has_photo} title={r.has_photo ? undefined : "Upload the photo first"} onClick={() => void generate([r.id])}>Generate</button>}
                {r.generated && <button type="button" className={smallBtn} disabled={act.busy} onClick={() => void open(r.id)}>View card</button>}
              </span>])} />
          </Panel>
        </div>
      )}
      {photoFor && <PhotoEditor name={photoFor.name} path={`/teacher/id-cards/${photoFor.id}/photo`} onClose={() => setPhotoFor(null)} onSaved={reload} />}
      <Modal open={!!view} title="ID card" onClose={() => setView(null)}>{view?.cards[0] && <div className="space-y-4"><IdCard cfg={view.settings} s={view.cards[0]} /><div className="flex justify-end border-t border-slate-100 pt-3"><button type="button" className={blueBtn} onClick={() => printIdCards(view.settings, view.cards)}>Print</button></div></div>}</Modal>
    </div>
  );
}
