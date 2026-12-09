"use client";

import { useState } from "react";
import { adminFetch, json, type Plan } from "@/lib/admin-api";
import { ErrorBanner, Modal, btnGhost, btnPrimary, inputCls } from "@/components/admin/ui";

const COLUMNS = ["School name", "Branch", "Board", "City", "State", "School email", "School phone", "Students", "Campus address", "Plan", "Start", "Admin name", "Admin email"] as const;
type Column = (typeof COLUMNS)[number];
const MAX = 50;
interface Line { row: number; values: Record<Column, string>; problem: string; result?: "done" | "failed"; password?: string }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Splits CSV text into rows and cells; quoted cells may hold commas and line breaks. */
function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); out.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out.filter((r) => r.some((x) => x.trim()));
}
const quote = (v: string) => {
  const safe = /^[=+\-@]/.test(v) ? `'${v}` : v; // keeps a spreadsheet from running a cell as a formula
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const download = (name: string, rows: string[][]) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + rows.map((r) => r.map(quote).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
};
const tempPassword = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("") + "7#";
};

/** Registers many schools from one CSV file: the school, its main campus and its admin account. */
export function BulkSchools({ onDone }: { onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const ready = lines.filter((l) => !l.problem && !l.result);
  const created = lines.filter((l) => l.result === "done");

  const show = () => {
    setOpen(true); setError(""); setLines([]);
    adminFetch<{ plans: Plan[] }>("/plans").then((r) => setPlans(r.plans)).catch((e: Error) => setError(e.message));
  };
  const close = () => {
    if (busy) return;
    if (created.length && !window.confirm("The temporary passwords are shown only here. Close anyway?")) return;
    setOpen(false);
    if (created.length) onDone?.();
  };

  const planFor = (name: string) => plans.find((p) => p.code.toLowerCase() === name.toLowerCase() || p.name.toLowerCase() === name.toLowerCase());
  const check = (v: Record<Column, string>): string => {
    if (v["School name"].length < 2) return "No school name";
    if (!v.City) return "No city";
    if (!EMAIL.test(v["School email"])) return "School email is not valid";
    if (!(Number(v.Students) >= 1)) return "Students must be a number";
    if (!v["Campus address"]) return "No campus address";
    if (!planFor(v.Plan)) return `Unknown plan "${v.Plan}"`;
    if (v.Start && !/^(trial|paid)$/i.test(v.Start)) return "Start is Trial or Paid";
    if (v["Admin name"].length < 2) return "No admin name";
    if (!EMAIL.test(v["Admin email"])) return "Admin email is not valid";
    return "";
  };

  const read = async (file: File) => {
    setError(""); setLines([]);
    const [head, ...body] = parseCsv((await file.text()).replace(/^﻿/, ""));
    const at = COLUMNS.map((c) => (head ?? []).findIndex((h) => h.trim().toLowerCase() === c.toLowerCase()));
    const missing = COLUMNS.filter((_, i) => at[i] < 0);
    if (missing.length) return setError(`The file is missing these columns: ${missing.join(", ")}.`);
    if (!body.length) return setError("The file has no schools.");
    if (body.length > MAX) return setError(`Upload up to ${MAX} schools at a time.`);
    const seen = new Set<string>();
    setLines(body.map((r, i) => {
      const values = Object.fromEntries(COLUMNS.map((c, k) => [c, (r[at[k]] ?? "").trim()])) as Record<Column, string>;
      const email = values["Admin email"].toLowerCase();
      const problem = check(values) || (seen.has(email) ? "Same admin email as an earlier row" : "");
      seen.add(email);
      return { row: i + 2, values, problem };
    }));
  };

  const register = async () => {
    const todo = ready;
    for (let n = 0; n < todo.length; n++) {
      const { row, values: v } = todo[n];
      setBusy(`Registering ${n + 1} of ${todo.length}…`);
      const update = (patch: Partial<Line>) => setLines((all) => all.map((l) => (l.row === row ? { ...l, ...patch } : l)));
      const password = tempPassword();
      const [first, ...rest] = v["Admin name"].split(/\s+/);
      let made = false;
      try {
        const school = await adminFetch<{ school: { id: string } }>("/schools", json("POST", {
          name: v["School name"], branch: v.Branch || null, board: v.Board || "CBSE", city: v.City, state: v.State || null,
          contact_email: v["School email"], contact_phone: v["School phone"] || null, student_estimate: Number(v.Students),
          plan_code: planFor(v.Plan)!.code, status: /^paid$/i.test(v.Start) ? "Active" : "Trial",
          admin: { first_name: first, last_name: rest.join(" ") || "Admin", email: v["Admin email"], password },
        }));
        made = true;
        update({ result: "done", password });
        await adminFetch(`/schools/${school.school.id}/campuses`, json("POST", { code: "MAIN", name: "Main campus", address: v["Campus address"], city: v.City, state: v.State || null, is_main: true }));
      } catch (e) {
        const why = e instanceof Error ? e.message : "Could not register";
        update(made ? { problem: `Registered, but the campus was not added: ${why}` } : { result: "failed", problem: why });
      }
    }
    setBusy("");
  };

  return (
    <>
      <button type="button" className={btnGhost} onClick={show}>Bulk upload</button>
      <Modal stayOpen open={open} title="Bulk upload schools" onClose={close}>
        <div className="space-y-3">
          <p className="text-[13px] text-slate-700">Download the template, add one school in each row and upload it. Up to {MAX} schools at a time. Documents are added later on each school&apos;s page.</p>
          <p className="text-xs text-slate-500">Plan: {plans.map((p) => p.name).join(", ") || "loading…"}. Start: Trial or Paid.</p>
          <button type="button" className={`${btnGhost} !px-3 !py-1.5 text-[13px]`} onClick={() => download("schools-template.csv", [[...COLUMNS], ["Green Valley High School", "", "CBSE", "Hyderabad", "Telangana", "office@school.example", "", "800", "12 Park Road", plans[0]?.name ?? "", "Trial", "Asha Rao", "admin@school.example"]])}>Download template</button>
          <input type="file" aria-label="Filled template (CSV)" accept=".csv,text/csv" className={inputCls} disabled={!!busy || !plans.length} onChange={(e) => { const f = e.target.files?.[0]; if (f) void read(f); e.target.value = ""; }} />
          <ErrorBanner message={error} />
          {lines.length > 0 && (
            <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full text-[12.5px]">
                <thead className="bg-slate-50 text-left text-slate-500"><tr><th className="px-3 py-2">Row</th><th className="px-3 py-2">School</th><th className="px-3 py-2">Status</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((l) => (
                    <tr key={l.row}>
                      <td className="px-3 py-1.5">{l.row}</td>
                      <td className="px-3 py-1.5 font-medium text-slate-900">{l.values["School name"] || "—"}</td>
                      <td className={`px-3 py-1.5 ${l.problem ? "text-rose-700" : l.result ? "text-emerald-700" : "text-slate-600"}`}>{l.problem || (l.result === "done" ? "Registered" : "Ready")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {created.length > 0 && !busy && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-slate-800">
              {created.length} {created.length === 1 ? "school" : "schools"} registered. Download the sign-in details now; the temporary passwords are not shown again.
              <button type="button" className="ml-2 font-semibold text-[#026f9b] underline" onClick={() => download("school-admin-logins.csv", [["School name", "Admin email", "Temporary password"], ...created.map((l) => [l.values["School name"], l.values["Admin email"], l.password ?? ""])])}>Download sign-in details</button>
            </div>
          )}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <span className="mr-auto text-xs text-slate-500">{busy}</span>
            <button type="button" className={btnGhost} disabled={!!busy} onClick={close}>Close</button>
            <button type="button" className={btnPrimary} disabled={!!busy || !ready.length} onClick={() => void register()}>Register {ready.length || ""} {ready.length === 1 ? "school" : "schools"}</button>
          </div>
        </div>
      </Modal>
    </>
  );
}
