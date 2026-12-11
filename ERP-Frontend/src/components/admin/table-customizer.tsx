"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal } from "lucide-react";
import { ToggleListModal } from "@/components/admin/toggle-list";

/**
 * "Customize" above every list: choose which columns show and drag them into the order wanted. It works on any table that
 * has four or more headed columns, so every list in every portal gets it; the choice is kept in this browser.
 * A table opts out with data-no-customize on it or on a parent.
 */
interface Entry { table: HTMLTableElement; bar: HTMLElement; cls: string; labels: string[]; key: string }
interface Prefs { hidden: string[]; order: string[] }

const entries = new Map<HTMLTableElement, Entry>();
let counter = 0;
const prefsOf = (key: string): Prefs => { try { return { hidden: [], order: [], ...(JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<Prefs>) }; } catch { return { hidden: [], order: [] }; } };

/** The row of column headings, when every heading is a single plain cell and there are four or more. */
function headRow(t: HTMLTableElement): HTMLTableRowElement | null {
  const rows = Array.from(t.querySelectorAll<HTMLTableRowElement>("thead tr"));
  const row = rows[rows.length - 1] ?? Array.from(t.rows).find((r) => r.querySelector("th"));
  if (!row) return null;
  const cells = Array.from(row.children) as HTMLTableCellElement[];
  return cells.length >= 4 && cells.every((c) => c.colSpan === 1 && c.rowSpan === 1) ? row : null;
}
const labelOf = (c: Element, i: number) => (c.textContent ?? "").trim().replace(/\s+/g, " ") || `Column ${i + 1}`;

/** Marks each cell with its original column, hides the unwanted ones (by style rule) and moves the rest into the chosen order. */
function apply(e: Entry) {
  const head = headRow(e.table);
  if (!head) return;
  const n = e.labels.length;
  const p = prefsOf(e.key);
  const rank = (l: string) => { const i = p.order.indexOf(l); return i < 0 ? 1e6 : i; };
  const want = e.labels.map((l, i) => i).sort((a, b) => (a === 0 ? -1 : b === 0 ? 1 : rank(e.labels[a]) - rank(e.labels[b]) || a - b));
  for (const row of Array.from(e.table.rows)) {
    const cells = Array.from(row.children) as HTMLTableCellElement[];
    if (cells.length !== n || cells.some((c) => c.colSpan > 1)) continue;
    cells.forEach((c, i) => { if (!c.dataset.mcaI) c.dataset.mcaI = String(i); });
    const sorted = [...cells].sort((a, b) => want.indexOf(Number(a.dataset.mcaI)) - want.indexOf(Number(b.dataset.mcaI)));
    if (sorted.some((c, i) => c !== cells[i])) sorted.forEach((c) => row.appendChild(c));
  }
}

function writeStyles() {
  let tag = document.getElementById("mca-columns") as HTMLStyleElement | null;
  if (!tag) { tag = document.createElement("style"); tag.id = "mca-columns"; document.head.appendChild(tag); }
  tag.textContent = Array.from(entries.values()).map((e) => {
    const hid = prefsOf(e.key).hidden;
    const ix = e.labels.map((l, i) => (i > 0 && hid.includes(l) ? i : -1)).filter((i) => i >= 0);
    return ix.map((i) => `.${e.cls} [data-mca-i="${i}"]{display:none}`).join("");
  }).join("");
}

export function TableCustomizer() {
  const [list, setList] = useState<Entry[]>([]);
  const [open, setOpen] = useState<Entry | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let frame = 0;
    const scan = () => {
      frame = 0;
      let changed = false;
      for (const [t, e] of entries) if (!t.isConnected) { e.bar.remove(); entries.delete(t); changed = true; }
      for (const t of Array.from(document.querySelectorAll<HTMLTableElement>("table"))) {
        if (t.closest("[data-no-customize],[role='dialog'],[data-mca-bar]") || t.hasAttribute("data-no-customize")) continue;
        const head = headRow(t);
        const known = entries.get(t);
        if (!head) { if (known) { known.bar.remove(); entries.delete(t); changed = true; } continue; }
        const labels = (Array.from(head.children) as Element[]).map(labelOf);
        const key = `mca.cols.${location.pathname}|${labels.join("|")}`;
        if (known) { if (known.key !== key) { known.labels = labels; known.key = key; changed = true; } apply(known); continue; }
        const bar = document.createElement("div");
        bar.dataset.mcaBar = "1";
        bar.className = "flex justify-end px-3 pt-2 print:hidden";
        t.parentElement?.insertBefore(bar, t);
        const cls = `mca-t-${++counter}`;
        t.classList.add(cls);
        const e: Entry = { table: t, bar, cls, labels, key };
        entries.set(t, e);
        apply(e);
        changed = true;
      }
      writeStyles();
      if (changed) setList(Array.from(entries.values()));
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(scan); };
    const watch = new MutationObserver(queue);
    watch.observe(document.body, { childList: true, subtree: true });
    queue();
    return () => { watch.disconnect(); if (frame) cancelAnimationFrame(frame); };
  }, []);

  const p = open ? prefsOf(open.key) : null;
  const ordered = open && p ? [open.labels[0], ...[...open.labels.slice(1)].sort((a, b) => (p.order.indexOf(a) < 0 ? 1e6 : p.order.indexOf(a)) - (p.order.indexOf(b) < 0 ? 1e6 : p.order.indexOf(b)))] : [];
  const save = (next: Prefs | null) => {
    if (!open) return;
    try { if (next && (next.hidden.length || next.order.length)) localStorage.setItem(open.key, JSON.stringify(next)); else localStorage.removeItem(open.key); } catch { /* lasts for this visit only */ }
    apply(open); writeStyles(); setTick((x) => x + 1);
  };
  void tick;
  return (
    <>
      {list.map((e) => createPortal(
        <button type="button" onClick={() => setOpen(e)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0294ce]"><SlidersHorizontal className="size-3.5 text-[#026f9b]" aria-hidden="true" />Customize</button>,
        e.bar, e.key + e.cls,
      ))}
      <ToggleListModal open={!!open} reorder title="Table Columns" subtitle="Choose visible columns and drag rows to set display order." heading="Column" onLabel="Visible"
        items={ordered.map((l, i) => ({ key: l, label: l, on: !p!.hidden.includes(l), locked: i === 0 }))}
        onApply={(on, order) => { save({ hidden: open!.labels.filter((l, i) => i > 0 && !on[l]), order }); setOpen(null); }}
        onReset={() => save(null)} onClose={() => setOpen(null)} />
    </>
  );
}
