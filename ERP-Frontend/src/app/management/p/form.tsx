"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { ErrorBanner, Field, Modal, btnGhost, btnPrimary, inputCls } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { useManagement } from "../context";
import { askConfirm } from "@/components/admin/dialog";

/** Whether this login may make a change. Changes about the whole group need a login that sees the whole group. */
export function useCan() {
  const { me } = useManagement();
  return (write: string) => me.writes.includes(write) && (me.whole || ["fee-rules", "policies", "certificates"].includes(write));
}

export interface Input {
  k: string; label: string; type?: "text" | "number" | "date" | "select";
  options?: [string, string][];
  /** An empty box is sent as nothing (null) rather than refused. */
  optional?: boolean;
  hint?: string;
}

/** The add and edit window of the group's own records. */
export function FormDialog({ title, inputs, start, path, extra, deletePath, submit = "Save", onClose, onDone }: {
  title: string; inputs: Input[]; start: Record<string, string | number | null | undefined>; path: string; extra?: Record<string, unknown>; deletePath?: string; submit?: string; onClose: () => void; onDone: () => void;
}) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(inputs.map((i) => [i.k, start[i.k] === null || start[i.k] === undefined ? "" : String(start[i.k])])));
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const send = async (go: () => Promise<unknown>) => {
    setBusy(true); setError("");
    try { await go(); onDone(); }
    catch (err) { setError(err instanceof Error ? err.message : "That did not work."); setBusy(false); }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    const body = Object.fromEntries(inputs.map((i) => {
      const raw = v[i.k].trim();
      if (!raw && i.optional) return [i.k, i.type === "text" || !i.type || i.type === "select" ? "" : null];
      return [i.k, i.type === "number" ? (raw ? Number(raw) : NaN) : raw];
    }));
    void send(() => schoolFetch(path, json("POST", { ...extra, ...body })));
  };
  return (
    <Modal open title={title} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          {inputs.map((i) => (
            <Field key={i.k} label={i.label} hint={i.hint}>
              {i.type === "select"
                ? <SearchSelect aria-label={i.label} className={inputCls} value={v[i.k]} onChange={(e) => setV({ ...v, [i.k]: e.target.value })}>{(i.optional || !v[i.k]) && <option value="">{i.optional ? "—" : "Choose"}</option>}{i.options?.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SearchSelect>
                : <input className={inputCls} type={i.type ?? "text"} step={i.type === "number" ? "any" : undefined} required={!i.optional} value={v[i.k]} onChange={(e) => setV({ ...v, [i.k]: e.target.value })} />}
            </Field>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
          {deletePath ? <button type="button" disabled={busy} className={`${btnGhost} text-[#ac2c28]`} onClick={async () => await askConfirm("Remove this record?") && void send(() => schoolFetch(deletePath, { method: "DELETE" }))}>Remove</button> : <span />}
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : submit}</button>
        </div>
      </form>
    </Modal>
  );
}

export const AddButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <div className="mb-3 flex justify-end print:hidden"><button type="button" className="rounded-full bg-[#026f9b] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#014a67]" onClick={onClick}>{label}</button></div>
);
