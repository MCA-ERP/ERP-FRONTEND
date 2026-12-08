"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { Head, whiteBtn } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { Row } from "../../school/s/dash-pages";
import { printHtml } from "../../school/s/fo-pages";
import { Barcode, svgText } from "../../school/s/library-pages2";
import { DeskCard, ScanBox, findCopy, useDesk, useExamples, type Found } from "./desk";
import { Done, Field, Status, StepStrip, Table, Tile, Tiles, card, day, inr, input, name, note, num, pill, post, primary, solid, useFind } from "./ui";
import { useFlash } from "@/components/admin/toast";

const Foot = ({ children }: { children: React.ReactNode }) => <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-3.5">{children}</div>;
const CardHead = ({ title }: { title: string }) => <div className="border-b border-slate-100 px-5 py-3.5"><h2 className="text-base text-slate-900">{title}</h2></div>;

// ═════════════ categories ═════════════
interface Category { id: string; code: string; name: string; description: string; class_no: string; shelf: string; titles: number; copies: number; lending: string; status: string }
export function Categories() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ items: Category[]; unlisted: number }>("/library/categories"), []);
  const act = useAction(reload);
  return (
    <div data-report>
      <Head title="Categories" subtitle="Categories decide the shelf, call number and whether a book can be taken home." />
      <StepStrip active="categories" />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !x} />
      {x && !x.items.length && x.unlisted > 0 && <p className={`${note} mb-4 flex flex-wrap items-center gap-3`}>{x.unlisted} categor{x.unlisted === 1 ? "y is" : "ies are"} used by your books but not listed here.<button type="button" className={solid} disabled={act.busy} onClick={() => void act.run(() => post("/library/categories/from-books"))}>Add from the books</button></p>}
      {x && <Table title="Categories" noun="categories" exportName="library-categories" empty="No categories yet. Add one under Add Category." head={["Code", "Category", "Class no.", "Shelf", "Titles", "Copies", "Lending"]}
        rows={x.items.map((c) => ({ key: c.id, find: `${c.code} ${c.name} ${c.description} ${c.class_no} ${c.shelf} ${c.lending}`, out: [c.code, c.name, c.class_no, c.shelf, c.titles, c.copies, c.lending], cells: [c.code || "—", name(c.name, c.description), c.class_no || "—", c.shelf || "—", num(c.titles), num(c.copies), <Status key="s" s={c.lending} />] }))} />}
    </div>
  );
}

export function AddCategory({ go }: { go: (tab: string) => void }) {
  const blank = { name: "", class_no: "", shelf: "", lending: "Issue", description: "" };
  const [f, setF] = useState(blank);
  const act = useAction(() => undefined);
  const save = async (e: FormEvent) => { e.preventDefault(); if (await act.run(() => post("/library/categories", f))) { setF(blank); go("categories"); } };
  return (
    <div>
      <Head title="Add Category" subtitle="Add a category. Its class number and shelf are used on spine labels." />
      <StepStrip active="categories" />
      <form onSubmit={save} className={card}>
        <CardHead title="New category" />
        <div className="space-y-4 p-5">
          <ErrorBanner message={act.error} />
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Category name"><input className={input} required minLength={2} maxLength={80} placeholder="For example, Sanskrit literature" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Class number (DDC)"><input className={input} maxLength={20} placeholder="For example, 891.2" value={f.class_no} onChange={(e) => setF({ ...f, class_no: e.target.value })} /></Field>
            <Field label="Shelf"><input className={input} maxLength={30} placeholder="For example, H2" value={f.shelf} onChange={(e) => setF({ ...f, shelf: e.target.value })} /></Field>
            <Field label="Lending"><select className={input} value={f.lending} onChange={(e) => setF({ ...f, lending: e.target.value })}><option value="Issue">Can be issued</option><option value="Reference">Reference only</option></select></Field>
          </div>
          <Field label="Description"><input className={input} maxLength={160} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        </div>
        <Foot><button type="submit" className={primary} disabled={act.busy}>Create category</button></Foot>
      </form>
    </div>
  );
}

// ═════════════ catalogue ═════════════
interface Title { id: string; title: string; author: string; category: string; publisher: string; year: number | null; isbn: string; available: number; copies: number; price: number }
interface Cat { titles: number; categories: number; copies: number; on_loan: number; overdue: number; available: number; items: Title[] }
interface Copy { id: string; book_id: string; accession_no: string; barcode: string; title: string; copy: number; call_no: string; shelf: string; status: string }
export function Catalogue() {
  const find = useFind();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Cat>("/library/books"), []);
  const [open, setOpen] = useState<Title | null>(null);
  return (
    <div data-report>
      <Head title="Catalogue" subtitle="Every title in the library with its copies. Open a title to see each copy's accession number." />
      <StepStrip active="books" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Titles" value={num(x.titles)} sub={`${x.categories} categor${x.categories === 1 ? "y" : "ies"}`} />
            <Tile label="Copies" value={num(x.copies)} sub="Each has its own accession no." />
            <Tile label="On loan" value={num(x.on_loan)} sub={`${num(x.overdue)} overdue`} />
            <Tile tone="green" label="Available" value={num(x.available)} sub="On the shelf" />
          </Tiles>
          <Table key={find} initialSearch={find} title="Catalogue" noun="titles" exportName="library-catalogue" empty="No books yet. Add them under Add Book." head={["Title", "Category", "Publisher", "ISBN", "Copies", "Price", ""]}
            filter={{ all: "All categories", options: [...new Set(x.items.map((b) => b.category).filter(Boolean))] }}
            rows={x.items.map((b) => ({ key: b.id, group: b.category, find: `${b.title} ${b.author} ${b.publisher} ${b.isbn}`, out: [`${b.title}${b.author ? ` · ${b.author}` : ""}`, b.category, [b.publisher, b.year].filter(Boolean).join(" · "), b.isbn, `${b.available} of ${b.copies} in`, b.price],
              cells: [name(b.title, b.author), b.category || "—", [b.publisher, b.year].filter(Boolean).join(" · ") || "—", b.isbn || "—", `${b.available} of ${b.copies} in`, inr(b.price), <button key="c" type="button" className={pill} onClick={() => setOpen(b)}>Copies</button>] }))} />
        </div>
      )}
      <Modal open={!!open} title={open ? open.title : ""} onClose={() => setOpen(null)}>{open && <BookCopies book={open} changed={reload} />}</Modal>
    </div>
  );
}

/** One title's copies, and adding more of them. */
function BookCopies({ book, changed }: { book: Title; changed: () => void }) {
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Copy[] }>("/library/copies"), [book.id]);
  const act = useAction(() => { reload(); changed(); });
  const [count, setCount] = useState("1"); const [done, setDone] = useFlash("");
  const mine = (data?.items ?? []).filter((c) => c.book_id === book.id);
  const add = async (e: FormEvent) => {
    e.preventDefault(); setDone("");
    const like = mine[0];
    let said = "";
    if (await act.run(async () => { const r = await post<{ added: number; first: string }>("/library/copies", { book_id: book.id, count: Number(count), shelf: like?.shelf ?? "", call_no: like?.call_no ?? "" }); said = `${r.added} cop${r.added === 1 ? "y" : "ies"} added, starting at accession no. ${r.first}.`; })) setDone(said);
  };
  return (
    <div className="space-y-3">
      <ErrorBanner message={error || act.error} />
      <Done text={done} />
      {loading && !data ? <Loading on /> : mine.length ? (
        <ul className="max-h-[45vh] divide-y divide-slate-100 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{mine.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2 text-[13px]"><span className="flex-1">{name(`Acc. ${c.accession_no}`, [c.barcode, c.call_no, c.shelf && `shelf ${c.shelf}`].filter(Boolean).join(" · "))}</span><Status s={c.status} /></li>
        ))}</ul>
      ) : <Empty text="No copies have an accession number yet." />}
      <form onSubmit={add} className="flex items-end gap-3 border-t border-slate-100 pt-3">
        <Field label="Add copies" className="w-32"><input type="number" min={1} max={100} required className={input} value={count} onChange={(e) => setCount(e.target.value)} /></Field>
        <button type="submit" className={primary} disabled={act.busy}>Add</button>
      </form>
    </div>
  );
}

// ═════════════ add book ═════════════
export function AddBook() {
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ categories: string[]; next_accession: number }>("/library/books/new"), []);
  const blank = { title: "", author: "", publisher: "", isbn: "", year: String(new Date().getFullYear()), category: "", price: "", copies: "1", source: "Purchase", source_ref: "" };
  const [f, setF] = useState(blank); const [done, setDone] = useFlash("");
  const act = useAction(reload);
  const category = f.category || data?.categories[0] || "";
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = async (e: FormEvent) => {
    e.preventDefault(); setDone("");
    let said = "";
    if (await act.run(async () => {
      const r = await schoolFetch<{ copies: number; first: string; last: string }>("/library/books", json("POST", { title: f.title, author: f.author, publisher: f.publisher, isbn: f.isbn, year: f.year ? Number(f.year) : undefined, category, price: Number(f.price) || 0, copies: Number(f.copies), source: f.source, source_ref: f.source_ref }));
      said = `Added. Accession number${r.copies === 1 ? ` ${r.first}` : `s ${r.first} to ${r.last}`} created. Print the barcodes under Barcodes.`;
    })) { setF(blank); setDone(said); }
  };
  return (
    <div>
      <Head title="Add Book" subtitle="Add a title and its copies. Each copy gets the next accession number and a barcode." />
      <StepStrip active="books" />
      <Done text={done} />
      <Loading on={loading && !data} />
      <form onSubmit={save} className={card}>
        <CardHead title="New book" />
        <div className="space-y-4 p-5">
          <ErrorBanner message={error || act.error} />
          {data && !data.categories.length && <p className={note}>Add a category first, under Categories.</p>}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Title"><input className={input} required maxLength={200} value={f.title} onChange={set("title")} /></Field>
            <Field label="Author"><input className={input} maxLength={120} value={f.author} onChange={set("author")} /></Field>
            <Field label="Publisher"><input className={input} maxLength={80} value={f.publisher} onChange={set("publisher")} /></Field>
            <Field label="ISBN"><input className={input} maxLength={20} placeholder="978…" value={f.isbn} onChange={set("isbn")} /></Field>
            <Field label="Year"><input type="number" min={1000} max={2100} className={input} value={f.year} onChange={set("year")} /></Field>
            <Field label="Category"><SearchSelect className={input} required value={category} onChange={set("category")}>{data?.categories.map((c) => <option key={c} value={c}>{c}</option>)}</SearchSelect></Field>
            <Field label="Price (₹)"><input type="number" min={0} max={1000000} required className={input} value={f.price} onChange={set("price")} /></Field>
            <div><Field label="Number of copies"><input type="number" min={1} max={100} required className={input} value={f.copies} onChange={set("copies")} /></Field>{data && <p className="mt-1 text-[11px] text-slate-500">Accession numbers {data.next_accession} onwards</p>}</div>
            <Field label="Source"><select className={input} value={f.source} onChange={set("source")}><option>Purchase</option><option>Donation</option></select></Field>
            <Field label="Bill / donor"><input className={input} maxLength={80} placeholder="Invoice no. or donor name" value={f.source_ref} onChange={set("source_ref")} /></Field>
          </div>
        </div>
        <Foot><button type="submit" className={primary} disabled={act.busy || !category}>Add book and create accession numbers</button></Foot>
      </form>
    </div>
  );
}

// ═════════════ accession register ═════════════
const CONDITIONS = ["Available", "Reference only", "Damaged", "Lost"];
export function AccessionRegister() {
  const find = useFind();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Copy[] }>("/library/copies"), []);
  const [view, setView] = useState<Copy | null>(null);
  const [f, setF] = useState({ status: "", shelf: "", call_no: "" });
  const act = useAction(reload);
  const out = view?.status === "Issued";
  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!view) return;
    const body = { shelf: f.shelf, call_no: f.call_no, ...(!out && f.status !== view.status ? { status: f.status } : {}) };
    if (await act.run(() => schoolFetch(`/library/copies/${view.id}`, json("PATCH", body)))) setView(null);
  };
  return (
    <div data-report>
      <Head title="Accession Register" subtitle="The accession register: one line for every physical copy, newest first." />
      <StepStrip active="books" />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table key={find} initialSearch={find} title="Accession register" noun="copies" exportName="accession-register" empty="No copies yet. Add books under Add Book." head={["Acc. no.", "Barcode", "Title", "Call no.", "Shelf", "Status", ""]}
        filter={{ all: "All", options: ["Available", "Issued", "Reference only", "Damaged", "Lost"] }}
        rows={data.items.map((c) => ({ key: c.id, group: c.status, find: `${c.accession_no} ${c.barcode} ${c.title} ${c.call_no} ${c.shelf}`, out: [c.accession_no, c.barcode, `${c.title} · copy ${c.copy}`, c.call_no, c.shelf, c.status],
          cells: [c.accession_no, c.barcode, <span key="t">{c.title} <span className="text-slate-500">· copy {c.copy}</span></span>, c.call_no || "—", c.shelf || "—", <Status key="s" s={c.status} />, <button key="v" type="button" className={pill} onClick={() => { setF({ status: c.status, shelf: c.shelf, call_no: c.call_no }); setView(c); }}>View</button>] }))} />}
      <Modal open={!!view} title={view ? `Acc. ${view.accession_no}` : ""} onClose={() => setView(null)}>{view && (
        <form onSubmit={save} className="space-y-3">
          <ErrorBanner message={act.error} />
          <dl><Row k="Title" v={`${view.title} · copy ${view.copy}`} /><Row k="Barcode" v={view.barcode} /><Row k="Status" v={view.status} /></dl>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Condition"><select className={input} disabled={out} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{(out ? ["Issued"] : CONDITIONS).map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Shelf"><input className={input} maxLength={30} value={f.shelf} onChange={(e) => setF({ ...f, shelf: e.target.value })} /></Field>
            <Field label="Call no."><input className={input} maxLength={40} value={f.call_no} onChange={(e) => setF({ ...f, call_no: e.target.value })} /></Field>
          </div>
          {out && <p className="text-xs text-slate-500">This copy is out with a member. Return it or mark it lost under Return &amp; Renew.</p>}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" className={pill} onClick={() => setView(null)}>Close</button><button type="submit" className={solid} disabled={act.busy}>Save</button></div>
        </form>
      )}</Modal>
    </div>
  );
}

// ═════════════ scan and look up ═════════════
export function ScanLookup() {
  const find = useFind();
  const examples = useExamples();
  const desk = useDesk(() => undefined);
  const [code, setCode] = useState(find); const [found, setFound] = useState<Found | null>(null);
  const search = (text: string) => { setCode(text); void desk.say(async () => { setFound(null); setFound(await findCopy(text)); return ""; }); };
  const x = found;
  return (
    <div>
      <Head title="Scan & Look Up" subtitle="Scan a barcode or type an accession number to find the copy and who has it." />
      <StepStrip active="barcodes" />
      <ErrorBanner message={examples.error || desk.error} />
      <DeskCard title="Look up a copy">
        <ScanBox label="Barcode or accession number" placeholder="Scan barcode or type accession no., e.g. BG10004" value={code} onChange={setCode} onFind={() => search(code)} busy={desk.busy} solidButton />
        {!!examples.data?.books.length && <p className="text-[11.5px] text-slate-500">Try {examples.data.books.slice(0, 2).map((b, i) => <span key={b.acc_no}>{i > 0 && " or "}<button type="button" className="font-medium text-[#026f9b] hover:underline" onClick={() => search(b.acc_no)}>{b.acc_no}</button> ({b.title}, on loan)</span>)}.</p>}
        {x && (
          <div className="space-y-3 rounded-xl border border-slate-200 p-3">
            <div className="flex items-start justify-between gap-3"><div><p className="text-[14px] text-slate-900">{x.book.title}</p><p className="text-[11.5px] text-slate-500">{[x.book.author, x.book.publisher].filter(Boolean).join(" · ")}</p></div><Status s={x.loan?.status ?? x.copy.status} /></div>
            <dl>
              <Row k="Acc. no." v={x.copy.accession_no} /><Row k="Barcode" v={x.copy.barcode} /><Row k="Category" v={x.book.category || "—"} /><Row k="Call no." v={x.copy.call_no || "—"} /><Row k="Shelf" v={x.copy.shelf || "—"} /><Row k="Price" v={inr(x.book.price)} />
              {x.loan ? <><Row k="Who has it" v={[x.loan.member, x.loan.group, x.loan.code].filter(Boolean).join(" · ")} /><Row k="Issued" v={day(x.loan.issued_on)} /><Row k="Due" v={day(x.loan.due_on)} /></> : <Row k="Who has it" v="Nobody" />}
            </dl>
            {x.history.length > 0 && <ul className="divide-y divide-slate-100 border-t border-slate-100">{x.history.map((h) => <li key={h.id} className="py-1.5 text-[12px] text-slate-600">{h.member} · {day(h.issued_on)} to {day(h.returned_on)}{h.status === "Lost" ? " · lost" : ""}</li>)}</ul>}
          </div>
        )}
      </DeskCard>
    </div>
  );
}

// ═════════════ barcode labels ═════════════
const MOST = 96;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function BarcodeLabels() {
  const find = useFind();
  const { data, error, loading } = useLoad(() => schoolFetch<{ items: Copy[] }>("/library/copies"), []);
  const [q, setQ] = useState(find);
  const found = (data?.items ?? []).filter((c) => c.status !== "Lost" && (!q.trim() || `${c.accession_no} ${c.barcode} ${c.title}`.toLowerCase().includes(q.trim().toLowerCase())));
  const labels = found.slice(0, MOST);
  const print = () => printHtml(`<!doctype html><html><head><meta charset="utf-8"><title>Labels</title><style>body{font:11px Arial;margin:10mm}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.l{border:1px dashed #999;padding:6px;text-align:center;height:26mm;overflow:hidden;break-inside:avoid}.l b{display:block;font-size:12px}</style></head><body><div class="g">${labels.map((c) => `<div class="l">${svgText(c.barcode)}<b>${esc(c.barcode)}</b>${esc(c.title)} · ${esc(c.accession_no)}${c.call_no ? `<br>${esc(c.call_no)}` : ""}</div>`).join("")}</div></body></html>`);
  return (
    <div>
      <Head title="Print Labels" subtitle="Print a barcode label for each copy. Scan it at the issue desk." action={<button type="button" className={whiteBtn} disabled={!labels.length} onClick={print}>Print labels</button>} />
      <StepStrip active="barcodes" />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && (
        <Panel title="Labels" sub={found.length > MOST ? `${MOST} of ${num(found.length)} shown. Search to pick others.` : `${labels.length} shown`}>
          <div className="border-b border-slate-100 px-4 py-3"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search accession no., barcode or title" aria-label="Search labels" className="w-full max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none focus:border-[#41afda]" /></div>
          {labels.length ? (
            <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">{labels.map((c) => <div key={c.id} className="rounded-lg border border-dashed border-slate-300 p-3 text-center"><Barcode text={c.barcode} /><p className="mt-1 text-[12px] font-semibold text-slate-900">{c.barcode}</p><p className="text-[11px] text-slate-500">{c.title} · {c.accession_no}</p>{c.call_no && <p className="text-[11px] text-slate-500">{c.call_no}</p>}</div>)}</div>
          ) : <Empty text="No copies to label. Add books under Books & Accession." />}
        </Panel>
      )}
    </div>
  );
}
