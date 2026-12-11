"use client";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { ToggleListModal } from "@/components/admin/toggle-list";

/**
 * "Customize" on a form opens a list of its fields with a switch for each: on means the field is required.
 * The choice is remembered in this browser; fields begin as the form's defaults say.
 */
interface Ctx { required: (key: string) => boolean }
const Required = createContext<Ctx | null>(null);

const kept = (id: string): Record<string, boolean> => {
  try { return JSON.parse(localStorage.getItem(`mca.required.${id}`) ?? "{}") as Record<string, boolean>; } catch { return {}; }
};

export function RequiredFields({ id, fields, defaults, children }: { id: string; fields: { key: string; label: string }[]; defaults: Record<string, boolean>; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState<Record<string, boolean>>(() => (typeof window === "undefined" ? {} : kept(id)));
  const required = useCallback((key: string) => mine[key] ?? defaults[key] ?? false, [mine, defaults]);
  const save = (next: Record<string, boolean>) => { setMine(next); try { localStorage.setItem(`mca.required.${id}`, JSON.stringify(next)); } catch { /* lasts for this visit only */ } };
  const value = useMemo(() => ({ required }), [required]);
  return (
    <Required.Provider value={value}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#f3f9fd] px-4 py-2.5">
        <p className="text-[13px] text-slate-600">Fields marked * are required.</p>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-[13px] font-semibold text-slate-800 hover:border-[#0294ce]">
          <SlidersHorizontal className="size-4 text-[#026f9b]" aria-hidden="true" />Customize
        </button>
      </div>
      <ToggleListModal open={open} title="Required Fields" subtitle="Choose which fields must be filled in." heading="Field" onLabel="Required"
        items={fields.map((f) => ({ key: f.key, label: f.label, on: required(f.key) }))}
        onApply={(on) => { save(on); setOpen(false); }} onReset={() => { setMine({}); try { localStorage.removeItem(`mca.required.${id}`); } catch { /* nothing kept */ } }} onClose={() => setOpen(false)} />
      {children}
    </Required.Provider>
  );
}

/** Whether a field is required right now; false outside a customizable form. */
export function useIsRequired(): (key: string) => boolean {
  const c = useContext(Required);
  return (key) => c?.required(key) ?? false;
}

/** The label of one field, with an asterisk when it is required. */
export function FieldLabel({ field, label }: { field?: string; label: string }) {
  const c = useContext(Required);
  const on = !!field && !!c?.required(field);
  return <span className="mb-1 block text-[12.5px] font-medium text-slate-900">{label}{on && <span className="text-rose-600" aria-hidden="true"> *</span>}</span>;
}
