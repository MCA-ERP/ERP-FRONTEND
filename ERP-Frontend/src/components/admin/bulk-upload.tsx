"use client";
import { useEffect, useRef, useState } from "react";
import type { DragEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, ChevronLeft, ChevronRight, Clock, CloudUpload, Download } from "lucide-react";
import { downloadCsv, saveExcel } from "@/components/admin/csv";
import { readSheet } from "./sheet-file";

/** Bulk upload in three steps: prepare the file, see every row checked, upload the good ones. */

export interface BulkField { key: string; label: string; required: boolean; format: string; example: string; date?: boolean }
export type BulkRow = Record<string, string>;
export interface BulkLine { line: number; values: BulkRow; problem: string }
export interface BulkResult { done: number; failed: { line: number; message: string }[]; /** shown with the result, such as sign-in details to download */ extra?: ReactNode }

interface Props {
  noun: string;
  templateName: string;
  fields: BulkField[];
  /** no longer used: files of any length are accepted */
  maxRows?: number;
  /** false while the lists the rows are checked against are still loading */
  ready?: boolean;
  /** one entry per row: what is wrong with it, or "" */
  check: (rows: BulkRow[]) => string[] | Promise<string[]>;
  /** `stopped()` turns true when the person presses Stop: finish the row in hand and leave the rest. */
  upload: (lines: BulkLine[], progress: (done: number) => void, stopped: () => boolean) => Promise<BulkResult>;
  /** Where the uploaded records can be seen, offered as "Open" when the upload ends. */
  openHref?: string;
  openLabel?: string;
  /** What Close does besides starting over, such as leaving the page. */
  onClose?: () => void;
}

const PAGE = 50;

/** Runs fn over the items a slice at a time, so one request never carries a whole file. */
export async function inBatches<T, R>(items: T[], size: number, fn: (slice: T[], from: number) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(await fn(items.slice(i, i + size), i));
  return out;
}

const clock = (ms: number) => { const t = Math.floor(ms / 1000); return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map((n) => String(n).padStart(2, "0")).join(":"); };
/** Seconds since the work began, ticking while it runs. */
function useElapsed(running: boolean): number {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!running) return;
    const from = Date.now();
    const t = setInterval(() => setMs(Date.now() - from), 500);
    return () => { clearInterval(t); };
  }, [running]);
  return running ? ms : 0;
}

const STEPS = ["Prepare", "Validate", "Upload"];

const clean = (s: string) => s.replace(/\*/g, "").trim().toLowerCase();

/** Any usual way of writing a date, including the day number Excel keeps, as DD/MM/YYYY; anything else is left as it is. */
function asDate(v: string): string {
  const pad = (n: number | string) => String(n).padStart(2, "0");
  if (/^\d{4,5}(\.\d+)?$/.test(v)) {
    const d = new Date(Math.round((Math.floor(Number(v)) - 25569) * 86_400_000));
    return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
  }
  const iso = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return `${pad(iso[3])}/${pad(iso[2])}/${iso[1]}`;
  const dmy = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  return dmy ? `${pad(dmy[1])}/${pad(dmy[2])}/${dmy[3]}` : v;
}

/** DD/MM/YYYY as YYYY-MM-DD, or "" when it is not a real date. */
export function isoDate(v: string): string {
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return "";
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : "";
}

export function BulkUpload({ noun, templateName, fields, ready = true, check, upload, openHref, openLabel, onClose }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [file, setFile] = useState("");
  const [lines, setLines] = useState<BulkLine[]>([]);
  const [parsed, setParsed] = useState<{ values: BulkRow[]; first: number } | null>(null);
  const [checking, setChecking] = useState(false);
  const [took, setTook] = useState(0);
  const [halted, setHalted] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [result, setResult] = useState<BulkResult | null>(null);
  const [over, setOver] = useState(false);
  const [page, setPage] = useState(1);
  const stop = useRef(false);
  const validating = useElapsed(checking);
  const uploading = useElapsed(step === 2 && busy);
  const input = useRef<HTMLInputElement>(null);
  const good = lines.filter((l) => !l.problem);
  const bad = lines.length - good.length;

  const reset = () => { setStep(0); setFile(""); setLines([]); setParsed(null); setChecking(false); setError(""); setResult(null); setDone(0); setPage(1); stop.current = false; if (input.current) input.current.value = ""; };

  const take = async (picked: File | undefined) => {
    if (!picked) return;
    setError(""); setLines([]); setParsed(null); setFile(""); setBusy(true);
    try {
      if (!ready) throw new Error("Still loading the school's lists. Try again in a moment.");
      const rows = await readSheet(picked);
      // the heading row is found by name, so title lines above it and reordered columns are fine
      const at = rows.findIndex((r) => r.some((c) => clean(c) === clean(fields[0].label)));
      if (at < 0) throw new Error(`No "${fields[0].label}" column was found. Start from the downloaded template.`);
      const head = rows[at].map(clean);
      const missing = fields.filter((f) => f.required && !head.includes(clean(f.label))).map((f) => f.label);
      if (missing.length) throw new Error(`The file has no ${missing.join(", ")} column.`);
      const body = rows.slice(at + 1);
      if (!body.length) throw new Error(`The file has no ${noun} in it.`);
      const values = body.map((r) => Object.fromEntries(fields.map((f) => {
        const i = head.indexOf(clean(f.label));
        const v = (i < 0 ? "" : r[i] ?? "").trim();
        return [f.key, f.date && v ? asDate(v) : v];
      })) as BulkRow);
      setParsed({ values, first: at + 2 });
      setFile(`${picked.name} · ${values.length.toLocaleString("en-IN")} rows`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    } finally {
      setBusy(false);
    }
  };

  /** Next: every row is checked on this screen, with a clock, before anything is uploaded. */
  const validate = async () => {
    if (!parsed) return;
    setStep(1); setChecking(true); setError(""); setPage(1);
    const began = Date.now();
    try {
      await new Promise((r) => setTimeout(r, 30)); // lets the screen show the progress bar first
      const problems = await check(parsed.values);
      setLines(parsed.values.map((v, i) => ({ line: parsed.first + i, values: v, problem: problems[i] ?? "" })));
    } catch (e) {
      setError(e instanceof Error ? e.message : "The rows could not be checked.");
      setStep(0);
    } finally { setTook(Date.now() - began); setChecking(false); }
  };

  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); };

  const send = async () => {
    setStep(2); setBusy(true); setError(""); setDone(0); stop.current = false; setHalted(false);
    try { setResult(await upload(good, setDone, () => stop.current)); }
    catch (e) { setError(e instanceof Error ? e.message : "The upload stopped."); }
    finally { setBusy(false); }
  };

  const labels = fields.map((f) => f.label);
  const examples = fields.map((f) => f.example);
  const primary = "inline-flex items-center gap-2 rounded-xl bg-[#026f9b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#014a67] disabled:cursor-not-allowed disabled:opacity-45";
  const plain = "inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-[#0294ce] disabled:opacity-45";
  const pg = "inline-flex h-8 min-w-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-[13px] font-semibold text-slate-700 hover:border-[#0294ce] disabled:cursor-not-allowed disabled:opacity-40";
  const th = "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap";
  const shown = lines.slice().sort((a, b) => Number(!a.problem) - Number(!b.problem) || a.line - b.line);
  /** The columns a row's problem names, so the cell itself can be marked. */
  const hit = (l: BulkLine, f: BulkField) => !!l.problem && (l.problem.toLowerCase().includes(f.label.toLowerCase()) || l.problem.toLowerCase().includes(f.key.toLowerCase()));
  /** The columns a message from the server names. */
  const named = (m: string) => fields.filter((f) => m.toLowerCase().includes(f.label.toLowerCase())).map((f) => f.label).join(", ");
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = Math.min(page, pages);
  const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - at) <= 1);
  const close = () => { reset(); onClose?.(); };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <ol className="flex flex-wrap items-center justify-center gap-3 border-b border-slate-200 px-4 py-4">
        {STEPS.map((s, i) => {
          const past = i < step || !!result;
          return (
            <li key={s} className="flex items-center gap-3" aria-current={i === step ? "step" : undefined}>
              {i > 0 && <span aria-hidden="true" className="hidden h-px w-16 bg-slate-200 sm:block lg:w-40" />}
              <span className={`flex size-8 items-center justify-center rounded-full text-sm font-bold ${past ? "bg-[#0a7f5b] text-white" : i === step ? "bg-[#026f9b] text-white" : "border border-slate-200 bg-slate-50 text-slate-500"}`}>{past ? <Check className="size-4" aria-hidden="true" /> : i + 1}</span>
              <span className={`text-sm ${i === step ? "font-semibold text-slate-900" : "text-slate-500"}`}>{s}</span>
            </li>
          );
        })}
      </ol>

      {error && <p role="alert" className="mx-6 mt-4 rounded-xl border border-[#f3c4c2] bg-[#fdeeee] px-4 py-2.5 text-[13px] text-[#ac2c28]">{error}</p>}

      {step === 0 && (
        <div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900">Bulk upload template &amp; guide</h3>
                <p className="mt-1 max-w-xl text-[13px] text-slate-500">Download the template, fill each column using the reference below, save it as CSV or Excel, and upload. Required fields must not be left blank.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={plain} onClick={() => saveExcel({ filename: templateName, header: labels, rows: [examples], plainHeader: true })}><Download className="size-4" aria-hidden="true" />Excel template</button>
                <button type="button" className={plain} onClick={() => downloadCsv(templateName, labels, [examples])}><Download className="size-4" aria-hidden="true" />CSV template</button>
              </div>
            </div>
            <div className="mt-4 max-h-80 overflow-auto rounded-xl border border-slate-200">
              <table data-no-customize className="w-full min-w-[520px] text-[13px]">
                <thead className="sticky top-0 bg-[#f3f9fd]"><tr><th className={th}>Field</th><th className={th}>Required</th><th className={th}>Expected format</th><th className={th}>Example</th></tr></thead>
                <tbody>{fields.map((f) => (
                  <tr key={f.key} className="border-t border-slate-100 align-top">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{f.label}</td>
                    <td className="px-4 py-2.5">{f.required ? <span className="rounded-full bg-[#dceff9] px-2.5 py-0.5 text-[11px] font-bold text-[#026f9b]">YES</span> : <span className="text-slate-400">—</span>}</td>
                    <td className="px-4 py-2.5 text-slate-700">{f.format}</td>
                    <td className="px-4 py-2.5"><code className="rounded bg-slate-100 px-2 py-0.5 text-[12px] text-slate-700">{f.example}</code></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Upload file</h3>
            <p className="mt-1 text-[13px] text-slate-500">Use the latest template to avoid upload errors.</p>
            <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
              className={`mt-4 flex min-h-[15rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center ${over ? "border-[#0294ce] bg-[#dceff9]" : "border-slate-300 bg-[#f3f9fd]"}`}>
              {file ? <CheckCircle2 className="size-9 text-[#0a7f5b]" aria-hidden="true" /> : <CloudUpload className="size-9 text-slate-500" aria-hidden="true" />}
              <span className="text-[15px] font-medium text-slate-900">{busy ? "Reading the file…" : file || "Drag a CSV or Excel file here, or"}</span>
              <span className="text-sm font-semibold text-[#026f9b] underline">{file ? "Choose another file" : "Browse files"}</span>
              <span className="text-xs text-slate-500">.csv or .xlsx</span>
              <input ref={input} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" aria-label="Choose a CSV or Excel file" onChange={(e) => void take(e.target.files?.[0])} />
            </label>
          </div>
        </div>
      )}

      {step === 1 && checking && (
        <div className="p-6" aria-live="polite">
          <div className="rounded-xl border border-slate-200 px-5 py-4">
            <div className="flex items-center justify-between text-[14px] text-slate-700"><span>Validating records · {(parsed?.values.length ?? 0).toLocaleString("en-IN")}</span><span className="inline-flex items-center gap-1.5 text-[12px] text-slate-500"><Clock className="size-3.5" aria-hidden="true" />{clock(validating)}</span></div>
            <div role="progressbar" aria-label="Validating" className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full w-1/3 animate-pulse rounded-full bg-[#026f9b]" /></div>
          </div>
        </div>
      )}

      {step === 1 && !checking && (
        <div className="p-6">
          <p className={`flex items-center gap-2 text-[15px] font-semibold ${good.length ? "text-[#0a7f5b]" : "text-[#ac2c28]"}`}><CheckCircle2 className="size-4" aria-hidden="true" />{good.length.toLocaleString("en-IN")} of {lines.length.toLocaleString("en-IN")} rows ready to upload<span className="ml-2 text-[12px] font-normal text-slate-500">checked in {clock(took)}</span></p>
          <p className="mt-1 text-[13px] text-slate-500">{bad ? `${bad} need fixing (shown first). Upload the ready rows now, or go back and choose a corrected file.` : "Click Upload to proceed."}</p>
          <div className="mt-4 max-h-[26rem] overflow-auto rounded-xl border border-slate-200">
            <table data-no-customize className="w-full min-w-[720px] text-[13px]">
              <thead className="sticky top-0 bg-[#f3f9fd]"><tr><th className={th}>#</th>{labels.map((l) => <th key={l} className={th}>{l}</th>)}<th className={th}>Check</th></tr></thead>
              <tbody>{shown.slice((at - 1) * PAGE, at * PAGE).map((l) => (
                <tr key={l.line} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 text-slate-500">{l.line}</td>
                  {fields.map((f) => <td key={f.key} title={hit(l, f) ? l.problem : undefined} className={`max-w-[16rem] truncate whitespace-nowrap px-4 py-2.5 ${hit(l, f) ? "bg-[#fdeeee] font-medium text-[#ac2c28]" : "text-slate-800"}`}>{l.values[f.key] || (hit(l, f) ? "(empty)" : "")}</td>)}
                  <td className="whitespace-nowrap px-4 py-2.5">{l.problem ? <span className="font-medium text-[#ac2c28]">{l.problem}</span> : <span className="font-medium text-[#0a7f5b]">Ready</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-slate-500">
            <span>{(at - 1) * PAGE + 1} – {Math.min(at * PAGE, shown.length)} of {shown.length.toLocaleString("en-IN")}</span>
            {pages > 1 && <nav aria-label="Pages" className="flex items-center gap-1">
              <button type="button" aria-label="Previous page" className={pg} disabled={at === 1} onClick={() => setPage(at - 1)}><ChevronLeft className="size-4" aria-hidden="true" /></button>
              {numbers.map((n, i) => <span key={n} className="flex items-center gap-1">{i > 0 && n - numbers[i - 1] > 1 && <span aria-hidden="true">…</span>}<button type="button" aria-current={n === at ? "page" : undefined} className={`${pg} ${n === at ? "!border-[#026f9b] !bg-[#026f9b] !text-white" : ""}`} onClick={() => setPage(n)}>{n}</button></span>)}
              <button type="button" aria-label="Next page" className={pg} disabled={at === pages} onClick={() => setPage(at + 1)}><ChevronRight className="size-4" aria-hidden="true" /></button>
            </nav>}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="p-6" aria-live="polite">
          {busy && <>
            <p className="flex items-center justify-between text-[15px] font-semibold text-slate-900"><span>Uploading {good.length.toLocaleString("en-IN")} {noun}…</span><span className="inline-flex items-center gap-1.5 text-[12px] font-normal text-slate-500"><Clock className="size-3.5" aria-hidden="true" />{clock(uploading)}</span></p>
            <p className="mt-1 text-[13px] text-slate-500">Keep this page open until it finishes. Stop leaves the rest for later.</p>
            <div className="mt-4 flex items-center gap-3">
              <div role="progressbar" aria-valuemin={0} aria-valuemax={good.length} aria-valuenow={done} aria-label="Upload progress" className="h-3 flex-1 overflow-hidden rounded-full bg-[#dceff9]"><div className={`h-full rounded-full bg-[#026f9b] transition-all ${done ? "" : "animate-pulse"}`} style={{ width: `${good.length ? Math.max(done ? 2 : 6, (done / good.length) * 100) : 0}%` }} /></div>
              <span className="w-14 text-right text-[13px] font-semibold tabular-nums text-slate-800">{good.length ? Math.round((done / good.length) * 100) : 0}%</span>
            </div>
            <p className="mt-2 text-[13px] tabular-nums text-slate-600">{done.toLocaleString("en-IN")} of {good.length.toLocaleString("en-IN")} {noun} done</p>
          </>}
          {result && <>
            <p className="flex items-center gap-2 text-[15px] font-semibold text-[#0a7f5b]"><CheckCircle2 className="size-4" aria-hidden="true" />{result.done} {noun} uploaded{halted ? " before you stopped it" : ""}</p>
            {result.extra}
            {result.failed.length > 0 && <>
              <p className="mt-2 text-[13px] font-medium text-[#ac2c28]">{result.failed.length} were not uploaded:</p>
              <div className="mt-2 max-h-80 overflow-auto rounded-xl border border-slate-200">
                <table data-no-customize className="w-full text-[13px]"><thead className="sticky top-0 bg-[#f3f9fd]"><tr><th className={th}>Row</th><th className={th}>Field</th><th className={th}>Error</th></tr></thead>
                  <tbody>{result.failed.map((f) => <tr key={f.line} className="border-t border-slate-100 align-top"><td className="px-4 py-2 text-slate-500">{f.line}</td><td className="px-4 py-2 font-medium text-[#ac2c28]">{named(f.message) || "—"}</td><td className="px-4 py-2 text-slate-800">{f.message}</td></tr>)}</tbody></table>
              </div>
            </>}
          </>}
        </div>
      )}

      <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
        {step === 1 && !checking && <button type="button" className={plain} onClick={reset}>Back</button>}
        {step === 0 && <button type="button" className={primary} disabled={!parsed || busy} onClick={() => void validate()}>Next</button>}
        {step === 1 && <button type="button" className={primary} disabled={!good.length || checking} onClick={() => void send()}><CloudUpload className="size-4" aria-hidden="true" />Upload</button>}
        {step < 2 && <button type="button" className={plain} onClick={close}>Close</button>}
        {step === 2 && busy && <button type="button" className={plain} onClick={() => { stop.current = true; setHalted(true); }}>Stop</button>}
        {step === 2 && !busy && <>
          <button type="button" className={plain} onClick={reset}>Upload another file</button>
          <button type="button" className={plain} onClick={close}>Close</button>
          {openHref && <button type="button" className={primary} onClick={() => router.push(openHref)}>{openLabel ?? "Open"}</button>}
        </>}
      </div>
    </div>
  );
}
