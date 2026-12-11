"use client";
import { useState } from "react";
import { Check, GripVertical, Lock, RotateCcw } from "lucide-react";
import { Modal } from "@/components/admin/ui";

export interface ToggleItem { key: string; label: string; on: boolean; /** shown first and always on */ locked?: boolean }

/**
 * A dialog of labelled switches: "Table Columns" (which columns show, and in what order) and "Required Fields"
 * (which fields must be filled). With `reorder`, rows can be dragged and the new order comes back from Apply.
 */
export function ToggleListModal({ open, title, subtitle, heading, onLabel, items, reorder, onApply, onReset, onClose }: {
  open: boolean; title: string; subtitle: string; heading: string; onLabel: string; items: ToggleItem[]; reorder?: boolean;
  onApply: (on: Record<string, boolean>, order: string[]) => void; onReset: () => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [order, setOrder] = useState<string[] | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const keys = order && order.length === items.length && order.every((k) => items.some((i) => i.key === k)) ? order : items.map((i) => i.key);
  const list = keys.map((k) => items.find((i) => i.key === k)!);
  const value = (i: ToggleItem) => i.locked ? true : draft[i.key] ?? i.on;
  const drop = (onto: string) => {
    if (!drag || drag === onto) return;
    const next = keys.filter((k) => k !== drag);
    next.splice(next.indexOf(onto) + (keys.indexOf(drag) < keys.indexOf(onto) ? 1 : 0), 0, drag);
    // a locked first row stays first
    const first = items.find((i) => i.locked)?.key;
    setOrder(first ? [first, ...next.filter((k) => k !== first)] : next);
    setDrag(null);
  };
  const clear = () => { setDraft({}); setOrder(null); setDrag(null); };
  return (
    <Modal open={open} title={title} onClose={onClose} stayOpen>
      <p className="-mt-2 mb-3 text-[13px] text-slate-500">{subtitle}</p>
      <div className="max-h-[55vh] overflow-auto rounded-xl border border-slate-200">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-[#f3f9fd] px-4 py-3 text-[12.5px] font-semibold text-slate-700"><span>{heading}</span><span>{onLabel}</span></div>
        {list.map((i) => (
          <div key={i.key} draggable={!!reorder && !i.locked} onDragStart={() => setDrag(i.key)} onDragOver={(e) => { if (reorder && !i.locked) e.preventDefault(); }} onDrop={() => drop(i.key)} onDragEnd={() => setDrag(null)}
            className={`flex items-center gap-3 border-t border-slate-100 px-4 py-3 text-[13.5px] first:border-t-0 ${i.locked ? "bg-slate-50" : ""} ${drag === i.key ? "opacity-40" : ""}`}>
            {reorder && (i.locked ? <Lock className="size-4 shrink-0 text-slate-400" aria-hidden="true" /> : <GripVertical className="size-4 shrink-0 cursor-grab text-slate-400" aria-hidden="true" />)}
            <span className="flex-1 text-slate-900">{i.label}{i.locked && reorder && <span className="ml-2 rounded bg-[#dceff9] px-1.5 py-0.5 text-[10px] font-bold text-[#026f9b]">PRIMARY</span>}</span>
            <button type="button" role="switch" aria-checked={value(i)} aria-label={`${i.label}: ${onLabel}`} disabled={i.locked} onClick={() => setDraft((d) => ({ ...d, [i.key]: !value(i) }))}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${value(i) ? "bg-[#026f9b]" : "bg-slate-300"} ${i.locked ? "opacity-50" : "cursor-pointer"}`}>
              <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${value(i) ? "left-[1.4rem]" : "left-0.5"}`} />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between">
        <button type="button" className="inline-flex items-center gap-2 text-[13.5px] font-medium text-slate-700 hover:text-slate-900" onClick={() => { clear(); onReset(); }}><RotateCcw className="size-4" aria-hidden="true" />Reset</button>
        <button type="button" className="inline-flex items-center gap-2 rounded-xl border border-[#026f9b] bg-white px-5 py-2 text-[13.5px] font-semibold text-[#026f9b] hover:bg-[#f3f9fd]" onClick={() => { onApply(Object.fromEntries(items.map((i) => [i.key, value(i)])), keys); clear(); }}><Check className="size-4" aria-hidden="true" />Apply</button>
      </div>
    </Modal>
  );
}
