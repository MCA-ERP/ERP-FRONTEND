"use client";

import { useState } from "react";
import { downloadCsv } from "@/components/admin/csv";
import { Panel } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { AddButton, FormDialog, useCan } from "./form";
import { BLUE, Empty, Grid, Note, Page, Status, Table, Tile, cell, dmy, money, num, pc, pillBtn } from "./ui";

interface Line { name: string; by: (number | null)[]; eliminated: number; total: number }
interface Item { id: string; kind: string; from_entity: string; to_entity: string; from_name: string; to_name: string; what: string; from_amount: number; to_amount: number; on_date: string; matched: boolean; difference: number }
interface Trustee { id: string; name: string; kind: string; pan: string; reg_valid_to: number | null; audit_year: string; audit_status: "Due" | "Filed" | null; audit_due: string | null; spent_pct: number | null; runs: string; income: number | null; spending: number | null; surplus: number | null }
interface Books {
  from: string; as_on: string; columns: string[]; has_books: boolean; without_books: string[];
  tiles: { income: number; spending: number; surplus: number; surplus_pct: number | null; eliminated: number };
  income: Line[]; expenses: Line[]; surplus: { by: number[]; total: number };
  balance: { total_assets: number; cash: number; months_of_spending: number | null; receivables: number | null; funds: number; owns: Line[]; owes: Line[] };
  entities: { id: string; name: string }[]; items: Item[]; trustees: Trustee[];
}
const PATH = "/management/consolidation";
const NO_BOOKS = <Empty title="Nothing to consolidate yet" note="This fills in from each school's Fee & Finance accounts once money is recorded." />;
const amount = (n: number | null) => (n === null || n === 0 ? "—" : money(n));
const Skipped = ({ d }: { d: Books }) => (d.without_books.length ? <p className="mt-3 text-[12px] text-slate-500">Not included (no accounts yet): {d.without_books.join(", ")}.</p> : null);

/** Accounts side by side: one column an entity, what is removed between them, and the group. */
function Statement({ title, sub, columns, sections }: { title: string; sub: string; columns: string[]; sections: { heading?: string; suffix?: string; lines: Line[] }[] }) {
  const head = ["Account", ...columns, "Eliminations", "Group"];
  const flat = sections.flatMap((s) => s.lines.map((l) => [l.name, ...l.by.map((n) => n ?? ""), l.eliminated || "", l.total]));
  return (
    <Panel title={title} sub={sub} right={<button type="button" className={pillBtn} onClick={() => downloadCsv(title.toLowerCase().replace(/[^a-z0-9]+/g, "-"), head, flat)}>Export</button>}>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-[#f3f9fd]"><tr>{head.map((h, i) => <th key={`${h}${i}`} className="whitespace-nowrap px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {sections.map((s, n) => [
              s.heading ? <tr key={`h${n}`}><td colSpan={head.length} className="px-4 py-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">{s.heading}</td></tr> : null,
              ...s.lines.map((l) => (
                <tr key={`${n}${l.name}`} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">{l.name}{s.suffix && <span className="ml-1 font-normal text-slate-500">{s.suffix}</span>}</td>
                  {l.by.map((v, i) => <td key={i} className="whitespace-nowrap px-4 py-3 text-slate-900">{amount(v)}</td>)}
                  <td className="whitespace-nowrap px-4 py-3 text-[#8a5a0b]">{amount(l.eliminated)}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">{amount(l.total)}</td>
                </tr>
              )),
            ])}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function AccountsPage() {
  return (
    <Page<Books> path={PATH}>
      {(d) => !d.has_books ? NO_BOOKS : (
        <>
          <Grid min={220}>
            <Tile label="Group income" value={money(d.tiles.income)} sub="After eliminations" bg={BLUE} />
            <Tile label="Group spending" value={money(d.tiles.spending)} bg={BLUE} />
            <Tile label="Group surplus" value={money(d.tiles.surplus)} sub={d.tiles.surplus_pct === null ? undefined : `${d.tiles.surplus_pct}% of income`} bg={BLUE} />
            <Tile label="Eliminated" value={money(d.tiles.eliminated)} sub="Between entities" bg={BLUE} />
          </Grid>
          <div className="mt-5"><Statement title="Consolidated income and expenditure" sub={`${dmy(d.from)} – ${dmy(d.as_on)}`} columns={d.columns}
            sections={[{ lines: d.income }, { suffix: "expense", lines: d.expenses }, { lines: [{ name: "Surplus", by: d.surplus.by, eliminated: 0, total: d.surplus.total }] }]} /></div>
          <Skipped d={d} />
        </>
      )}
    </Page>
  );
}
export function BalanceSheetPage() {
  return (
    <Page<Books> path={PATH}>
      {(d) => !d.has_books ? NO_BOOKS : (
        <>
          <Grid min={220}>
            <Tile label="Total assets" value={money(d.balance.total_assets)} bg={BLUE} />
            <Tile label="Cash and bank" value={money(d.balance.cash)} sub={d.balance.months_of_spending === null ? undefined : `${d.balance.months_of_spending} months of spending`} bg={BLUE} />
            <Tile label="Fee receivables" value={money(d.balance.receivables)} sub="Fees due today, from Fee & Finance" bg={BLUE} />
            <Tile label="Funds and reserves" value={money(d.balance.funds)} bg={BLUE} />
          </Grid>
          <div className="mt-5"><Statement title="Consolidated balance sheet" sub={dmy(d.as_on)} columns={d.columns} sections={[{ heading: "What the group owns", lines: d.balance.owns }, { heading: "What the group owes and its funds", lines: d.balance.owes }]} /></div>
          <Note>Loans recorded under Between-entity Items are taken out of both sides. Each entity must also carry them in its own accounts, or the totals will not match.</Note>
          <Skipped d={d} />
        </>
      )}
    </Page>
  );
}

export function BetweenEntityPage() {
  const can = useCan()("intercompany");
  const [edit, setEdit] = useState<Partial<Item> | null>(null);
  return (
    <Page<Books> path={PATH}>
      {(d, reload) => {
        const options = d.entities.map((e): [string, string] => [e.id, e.name]);
        return (
          <>
            {can && d.entities.length > 1 && <AddButton label="+ Add item" onClick={() => setEdit({})} />}
            <Table title="Between-entity transactions" noun="items" head={["Type", "Between", "What", "Amount", "Both sides match"]}
              rows={d.items.map((x) => [cell(x.kind), cell(`${x.from_name} → ${x.to_name}`), cell(x.what), cell(x.from_amount, money(x.from_amount)), cell(x.matched ? "Matched" : "Different", x.matched ? <Status status="Matched" /> : <Chip tone="bad">Differs by {money(x.difference)}</Chip>)])}
              actions={can ? d.items.map((x) => <button key={x.id} type="button" className={pillBtn} onClick={() => setEdit(x)}>Edit</button>) : undefined}
              empty={d.entities.length > 1 ? "No transactions between entities yet." : "This needs at least two legal entities in the group."} />
            <Note>Each side&apos;s own figure is kept. If one entity books a different amount, it shows here as a difference, and only the agreed part is removed from the group totals.</Note>
            {edit && <FormDialog title={edit.id ? "Edit item" : "Add item"} path="/management/intercompany" extra={edit.id ? { id: edit.id } : undefined} deletePath={edit.id ? `/management/intercompany/${edit.id}` : undefined}
              start={{ kind: edit.kind, from_entity: edit.from_entity, to_entity: edit.to_entity, what: edit.what, from_amount: edit.from_amount, to_amount: edit.to_amount, on_date: edit.on_date ?? new Date().toLocaleDateString("en-CA") }} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }}
              inputs={[
                { k: "kind", label: "Type", type: "select", options: ["Loan", "Interest", "Shared services", "Other"].map((k): [string, string] => [k, k]) }, { k: "on_date", label: "Date", type: "date" },
                { k: "from_entity", label: "From (lender or payer)", type: "select", options }, { k: "to_entity", label: "To (borrower or receiver)", type: "select", options },
                { k: "what", label: "What" }, { k: "from_amount", label: "Amount in the first books (₹)", type: "number" }, { k: "to_amount", label: "Amount in the second books (₹)", type: "number" },
              ]} />}
          </>
        );
      }}
    </Page>
  );
}

const Line_ = ({ k, children }: { k: string; children: React.ReactNode }) => <div className="flex justify-between gap-3 py-0.5"><dt className="text-slate-600">{k}</dt><dd className="font-semibold tabular-nums text-slate-900">{children}</dd></div>;
export function TrusteePage() {
  const can = useCan()("entities");
  const [edit, setEdit] = useState<Trustee | null>(null);
  return (
    <Page<Books> path={PATH}>
      {(d, reload) => !d.trustees.length ? <Empty title="No legal entity yet" note="My Class Assist adds the group's trusts and societies." /> : (
        <>
          <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))" }}>
            {d.trustees.map((t) => {
              const audit = t.audit_status === "Filed" ? "Filed" : t.audit_status === "Due" ? `Due${t.audit_due ? ` ${dmy(t.audit_due)}` : ""}` : "";
              const lines: [string, string][] = [["Legal entity", t.name], ["Type", t.kind], ["Runs", t.runs], ["PAN", t.pan], [`Income (from ${dmy(d.from)})`, num(t.income)], ["Spending", num(t.spending)], ["Surplus", num(t.surplus)], ["12A and 80G valid to", t.reg_valid_to ? String(t.reg_valid_to) : ""], [`Audit ${t.audit_year} (Form 10B)`.replace("  ", " "), audit], ["Spent on objects (85% rule)", t.spent_pct === null ? "" : `${t.spent_pct}%`]];
              return (
                <section key={t.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <h2 className="text-[15px] font-semibold text-slate-900">{t.name}</h2>
                  <p className="mt-1.5 text-[11.5px] text-slate-500">{[t.kind, t.runs ? `runs ${t.runs}` : "", t.pan ? `PAN ${t.pan}` : ""].filter(Boolean).join(" · ")}</p>
                  <dl className="mt-3 flex-1 text-[12.5px]">
                    <Line_ k="Income">{money(t.income)}</Line_>
                    <Line_ k="Spending">{money(t.spending)}</Line_>
                    <Line_ k="Surplus">{money(t.surplus)}</Line_>
                    <Line_ k="12A and 80G">{t.reg_valid_to ? `Valid to ${t.reg_valid_to}` : "—"}</Line_>
                    <Line_ k={`Audit ${t.audit_year} (Form 10B)`}>{audit ? <Chip tone={t.audit_status === "Filed" ? "good" : "warn"}>{audit}</Chip> : "—"}</Line_>
                    <Line_ k="Spent on objects (85% rule)">{pc(t.spent_pct)}</Line_>
                  </dl>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[12.5px] text-slate-500">For trustees
                    <span className="flex gap-2">{can && <button type="button" className={pillBtn} onClick={() => setEdit(t)}>Edit</button>}<button type="button" className={pillBtn} onClick={() => downloadCsv(`trustee-statement-${t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, ["Item", "Value"], lines)}>Download statement</button></span>
                  </div>
                </section>
              );
            })}
          </div>
          {edit && <FormDialog title={`${edit.name} · registrations and audit`} path={`/management/entities/${edit.id}`} start={{ ...edit }} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }}
            inputs={[
              { k: "pan", label: "PAN", optional: true }, { k: "reg_valid_to", label: "12A and 80G valid to (year)", type: "number", optional: true },
              { k: "audit_year", label: "Audit year", optional: true, hint: "Like 2025–26" }, { k: "audit_status", label: "Form 10B", type: "select", optional: true, options: [["Due", "Due"], ["Filed", "Filed"]] },
              { k: "audit_due", label: "Audit due on", type: "date", optional: true }, { k: "spent_pct", label: "Spent on objects (%)", type: "number", optional: true },
            ]} />}
        </>
      )}
    </Page>
  );
}
