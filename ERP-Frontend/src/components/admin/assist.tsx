"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, Check, Copy, Download, ExternalLink, Loader2, MessageSquare, Mic, Sparkles, X } from "lucide-react";
import { adminFetch, json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { downloadCsv } from "./csv";
import { Answer } from "./assist-answer";
import { useDictation } from "./voice";
import { useDragWidth } from "./use-drag-width";
import { findNavigation, type NavConfig } from "@/app/super-admin/s/navigate";
import { MENU as SCHOOL_MENU, BUILT as SCHOOL_BUILT, sectionHref as schoolHref } from "@/app/school/s/menu-config";
import { SearchSelect } from "@/components/ui/search-select";

type Cell = string | number | null;
type Action = { kind: "export"; label: string; name: string; head: string[]; rows: Cell[][]; auto?: boolean } | { kind: "link"; label: string; href: string; go?: boolean } | { kind: "ask"; label: string };
interface Msg { role: "user" | "assistant"; content: string; actions?: Action[] }

type LinkAction = Extract<Action, { kind: "link" }>;

const KINDS = ["Maintenance notice", "Release notes", "Policy update"];
const SCHOOL_NAV: NavConfig = { menu: SCHOOL_MENU, href: schoolHref, only: SCHOOL_BUILT };
const SCHOOL_IDEAS = [
  "How many students are in each class?",
  "Export the students list",
  "List all staff",
  "Which classes have no class teacher?",
  "Show recent activity",
  "Open student statistics",
  "How do I add a qualification?",
];
const HR_IDEAS = ["What is HR like today?", "How many leave requests are waiting?", "Where is this month's payroll?", "How is hiring going?", "Open Payroll Approval", "What needs my attention?"];
const ACCOUNTS_IDEAS = ["How much was collected today?", "Who has overdue fees?", "Show the latest receipts", "How do I collect a fee at the counter?", "Which concessions do we offer?", "Export overdue fees"];
const ADMISSIONS_IDEAS = ["How many enquiries came in this week?", "Which follow-ups are due today?", "Where is the Sharma family in the pipeline?", "How many seats are left?", "Open Lead Management", "What needs my attention?"];
const APPLICANT_IDEAS = ["Where is my application now?", "Which documents are still pending?", "How much have I paid and what is due?", "Which classes have seats left?", "What is the fee for Class 1?", "Open Upload Documents"];
const TEACHER_IDEAS = ["What are my classes today?", "Which class do I teach next?", "List the classes I teach", "Open daily attendance", "Where do I apply for leave?", "What needs my attention?"];
const GATE_IDEAS = ["Who is inside now?", "Which visitors are overstaying?", "Which gate passes are waiting?", "Who left early today?", "Open Check In", "What needs my attention?"];
const STORE_IDEAS = ["What is low in stock?", "Which orders are on the way?", "What maintenance is due?", "Which repairs are open?", "Open Goods Receipt", "What needs my attention?"];
const LIBRARY_IDEAS = ["Which books are overdue?", "How much is due in fines?", "What was issued today?", "Is Wings of Fire available?", "Open Issue Book", "What needs my attention?"];
const MANAGEMENT_IDEAS = [
  "What needs my attention today?",
  "Compare fee collection across the schools",
  "Which school has the lowest attendance?",
  "Open the branch comparison",
];
const HOSTEL_IDEAS = ["How many beds are free?", "Who is away tonight?", "Which complaints are overdue?", "Who is in room B-101?", "Open Floor Plan", "What needs my attention?"];
const IDEAS = [
  "Export all schools list",
  "Which schools need attention?",
  "How many schools are active right now?",
  "Which schools are waiting for approval?",
  "Export overdue invoices",
  "Show open support tickets",
  "Who signed in most recently?",
  "How many schools are in each state?",
  "Open payment gateway",
  "How do I create a new role?",
];

/** The "Ask AI" button in the corner of the Super Admin portal, with its chat panel. */
export function Assist({ scope = "admin", push = false, inline = false, onOpenChange, nav, guide }: { scope?: "admin" | "school" | "teacher" | "accounts" | "admissions" | "applicant" | "hr" | "transport" | "parent" | "gate" | "library" | "inventory" | "hostel" | "management"; push?: boolean; inline?: boolean; onOpenChange?: (open: boolean) => void; nav?: NavConfig; guide?: string }) {
  const teacher = scope === "teacher";
  const acct = scope === "accounts";
  const adm = scope === "admissions";
  const fam = scope === "applicant";
  const hr = scope === "hr";
  const bus = scope === "transport";
  const par = scope === "parent";
  const gate = scope === "gate";
  const lib = scope === "library";
  const store = scope === "inventory";
  const stay = scope === "hostel";
  const group = scope === "management";
  const guided = teacher || acct || adm || fam || hr || bus || par || gate || lib || store || stay || group;
  const base = group ? "/management" : stay ? "/hostel" : store ? "/inventory" : lib ? "/library" : gate ? "/gate" : par ? "/parent" : bus ? "/transport" : hr ? "/hr" : acct ? "/accounts" : adm ? "/admissions" : fam ? "/applicant" : "/teacher";
  const school = scope === "school" || guided;
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);
  const { w: panelW, begin: beginDrag, reset: resetW } = useDragWidth("assist-width", 400, 320, 640, "left");
  useEffect(() => { document.documentElement.style.setProperty("--assist-w", `${panelW}px`); }, [panelW]);
  // while the panel sits beside the page, the top bar makes room instead of being cut off (globals.css)
  useEffect(() => {
    if (!open || !push) return;
    document.documentElement.dataset.assist = "open";
    return () => { delete document.documentElement.dataset.assist; };
  }, [open, push]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"ask" | "notice">("ask");
  const [kind, setKind] = useState(KINDS[0]);
  const [points, setPoints] = useState("");
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedAt, setCopiedAt] = useState<number | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  // the box is one line high and grows with what is typed, up to four lines or so
  useEffect(() => {
    const box = input.current;
    if (!box) return;
    box.style.height = "auto";
    if (text) box.style.height = `${Math.min(box.scrollHeight, 112)}px`;
  }, [text, open]);
  const end = useRef<HTMLDivElement>(null);
  const send = async (raw: string) => {
    const content = raw.trim();
    if (!content || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content }];
    setText("");
    setError("");
    // "open payment gateway", "go to schools": take the person there
    const dest = findNavigation(content, guided ? nav : school ? SCHOOL_NAV : undefined);
    if (dest?.how) {
      // "how can I open the roles page": the path in bold, and a button, nothing more
      const reply = `Open **${dest.label.replaceAll("›", "→")}**.`;
      setMsgs([...next, { role: "assistant", content: reply, actions: [{ kind: "link", label: "Open it", href: dest.href }] }]);
      return;
    }
    if (dest) {
      setMsgs([...next, { role: "assistant", content: `Opening **${dest.label.replaceAll("›", "→")}**.` }]);
      router.push(dest.href);
      window.setTimeout(() => setOpen(false), 350);
      return;
    }
    setMsgs(next);
    setBusy(true);
    try {
      const payload = { messages: next.slice(-12).map((m) => ({ role: m.role, content: m.content })), page: pathname, ...(guided ? { guide } : {}) };
      const r = guided
        ? await schoolFetch<{ reply: string; actions?: Action[] }>(`${base}/assist/chat`, json("POST", payload))
        : school
        ? await schoolFetch<{ reply: string; actions?: Action[] }>("/school/assist/chat", json("POST", payload))
        : await adminFetch<{ reply: string; actions?: Action[] }>("/assist/chat", json("POST", payload));
      setMsgs([...next, { role: "assistant", content: r.reply, actions: r.actions }]);
      if (adm) window.dispatchEvent(new Event("assist-changed"));

      // "open payment gateway" in any language: the assistant says go, and the portal goes
      const go = r.actions?.find((a): a is Extract<Action, { kind: "link" }> => a.kind === "link" && a.go === true);
      if (go) { router.push(go.href); window.setTimeout(() => setOpen(false), 600); }
      // an export that was asked for opens its Excel / PDF / CSV window straight away
      const auto = r.actions?.find((a): a is Extract<Action, { kind: "export" }> => a.kind === "export" && a.auto === true);
      if (auto) downloadCsv(auto.name, auto.head, auto.rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The assistant could not answer.");
    } finally {
      setBusy(false);
    }
  };

  const copyAnswer = async (i: number, answer: string) => {
    try { await navigator.clipboard.writeText(answer.replaceAll("**", "")); setCopiedAt(i); } catch { setError("Could not copy. Select the text and copy it yourself."); }
  };
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);

  const submit = (e: FormEvent) => { e.preventDefault(); void send(text); };


  // asking by voice, like dictation in a chat app: the recording is turned into text and sent when you stop talking
  const voice = useDictation({ onText: (t) => { setText(t); void send(t); }, onError: (m) => setError(m), endpoint: guided ? `${base}/assist/transcribe` : school ? "/school/assist/transcribe" : "/admin/assist/transcribe" });
  useEffect(() => { if (!open) voice.cancel(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const makeDraft = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || points.trim().length < 5) return;
    setError("");
    setCopied(false);
    setBusy(true);
    try {
      const r = await adminFetch<{ draft: string }>("/assist/notice", json("POST", { points, kind }));
      setDraft(r.draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The assistant could not draft that.");
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(draft); setCopied(true); } catch { setError("Could not copy. Select the text and copy it yourself."); } };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={inline
          ? "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#026f9b] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#026f9b] print:hidden"
          : `fixed bottom-5 right-5 z-40 ${open && push ? "lg:hidden" : ""} inline-flex items-center gap-2 rounded-full bg-[#026f9b] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-900/25 transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#026f9b] print:hidden`}
      >
        <Sparkles className={inline ? "size-4" : "size-[18px]"} strokeWidth={2} aria-hidden="true" />
        Ask AI
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <>
          <div className={`fixed inset-0 z-50 bg-slate-900/30 ${push ? "lg:hidden" : ""}`} onClick={() => setOpen(false)} aria-hidden="true" />
          <aside role="dialog" aria-label="MCA Assist" style={{ width: `min(${panelW}px,100vw)` }} className={`fixed right-0 top-0 z-50 flex h-[100dvh] flex-col border-l border-slate-200 bg-white shadow-2xl ${push ? "lg:shadow-none" : ""}`}>
            <div role="separator" aria-orientation="vertical" aria-label="Resize assistant" title="Drag to resize" onPointerDown={beginDrag} onDoubleClick={resetW} className="absolute inset-y-0 -left-1 z-10 hidden w-2 cursor-col-resize hover:bg-[#0294CE]/30 lg:block" />
            <header className="flex h-14 shrink-0 sm:h-[67px] items-center justify-between gap-3 border-b border-slate-200 bg-[#f3f5f7] px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#dceff9] text-[#026f9b]"><Sparkles className="size-4" aria-hidden="true" /></span>
                <p className="truncate text-[15px] font-bold text-slate-900">MCA Assist</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="grid size-9 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-[#41afda]"><X className="size-4" aria-hidden="true" /></button>
            </header>

            {!school && <div role="tablist" className="flex gap-1 border-b border-slate-200 px-5">
              {([["ask", "Ask"], ["notice", "Draft a notice"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => { setMode(k); setError(""); }}
                  className={`-mb-px border-b-2 px-3 py-2.5 text-sm ${mode === k ? "border-[#0294ce] font-bold text-slate-900" : "border-transparent font-semibold text-slate-500"}`}>{l}</button>
              ))}
            </div>}

            {mode === "notice" ? (
              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <p className="text-sm text-slate-500">Turn a few points into a notice for school administrators. You review it before it goes anywhere.</p>
                <form onSubmit={makeDraft} className="space-y-3">
                  <label className="block text-sm font-medium text-slate-700">Type
                    <SearchSelect value={kind} onChange={(e) => setKind(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                      {KINDS.map((k) => <option key={k}>{k}</option>)}
                    </SearchSelect>
                  </label>
                  <label className="block text-sm font-medium text-slate-700">What it is about
                    <textarea value={points} onChange={(e) => setPoints(e.target.value)} rows={5} maxLength={2000} placeholder="One point per line: when, what changes, what schools need to do"
                      className="mt-1 w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal outline-none focus:border-[#0294ce] focus:ring-2 focus:ring-[#0294ce]/30" />
                  </label>
                  <button type="submit" disabled={busy || points.trim().length < 5} className="rounded-full bg-[#e53a35] px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? "Drafting…" : "Draft notice"}</button>
                </form>
                {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
                {draft && (
                  <div className="space-y-2">
                    <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={14} aria-label="Draft notice" className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed" />
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <button type="button" onClick={() => void copy()} className="font-semibold text-[#026f9b] hover:underline">{copied ? "Copied" : "Copy"}</button>
                      <Link href="/super-admin/communication/announcements" onClick={() => setOpen(false)} className="font-semibold text-[#026f9b] hover:underline">Open Announcements to send it</Link>
                    </div>
                    <p className="text-xs text-slate-400">AI-written: check every date and fact before you send.</p>
                  </div>
                )}
              </div>
            ) : (
            <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3 sm:px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {!msgs.length && (
                <div>
                  <div className="px-2 pb-5 pt-4 text-center">
                    <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#dceff9] text-[#026f9b]"><Sparkles className="size-6" aria-hidden="true" /></span>
                    <h2 className="mt-3 text-xl text-slate-900">How can I help?</h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">{group ? "Ask about students, attendance, fees, finance, admissions and alerts across your schools. I answer from group totals and never change anything." : stay ? "Ask about hostels, beds, residents, the mess and complaints. I answer from your school's hostel records and never change anything." : store ? "Ask about stock, purchase orders, assets and maintenance. I answer from your school's store records and never change anything." : lib ? "Ask about books, copies, loans, overdue books, members and fines. I answer from your school's library records and never change anything." : gate ? "Ask about visitors, gate passes, movement and emergency contacts. I answer from your school's gate records and never change anything." : par ? "Ask about your children: attendance, results, fees, homework, the school bus and notices. I answer only from your own family's records and never change anything." : bus ? "Ask about vehicles, drivers, routes, trips and students on the bus. I answer from your school's transport records and never change anything." : hr ? "Ask about staff, attendance, leave, hiring and payroll status. I answer from your school's HR records and never change anything." : fam ? "Ask about your application, documents, fees and the school's admission details. I answer only from your own records and the school's public information, and never change anything." : adm ? "Ask about enquiries, leads, applications and seats. I answer from your school's admission records and can add enquiries, make leads, log follow-ups and send applications when you ask." : acct ? "Ask about collections, dues, receipts and concessions. I answer from your school's fee records and never change anything." : teacher ? "Ask about your day, classes and students. I answer from your own records and never change anything." : school ? "Ask about your school. I answer from your school's live data and can export lists, but never change anything." : "Ask about your platform. I answer from live data and can export lists, but never change anything."}</p>
                  </div>
                  <p className="mb-1.5 rounded-lg bg-gradient-to-r from-[#0294ce]/25 via-[#0294ce]/10 to-transparent px-2.5 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#026f9b]">Try asking</p>
                  {(group ? MANAGEMENT_IDEAS : stay ? HOSTEL_IDEAS : store ? STORE_IDEAS : lib ? LIBRARY_IDEAS : gate ? GATE_IDEAS : hr ? HR_IDEAS : fam ? APPLICANT_IDEAS : adm ? ADMISSIONS_IDEAS : acct ? ACCOUNTS_IDEAS : teacher ? TEACHER_IDEAS : school ? SCHOOL_IDEAS : IDEAS).map((q) => (
                    <button key={q} type="button" onClick={() => void send(q)} className="group flex w-full items-center gap-2.5 rounded-full px-2.5 py-1.5 text-left text-[13.5px] font-medium text-slate-900 transition hover:bg-[#0294ce]/10">
                      <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-[#026f9b]"><MessageSquare className="size-3.5" strokeWidth={1.75} aria-hidden="true" /></span>
                      <span className="min-w-0 flex-1">{q}</span>
                    </button>
                  ))}
                </div>
              )}
              {msgs.map((m, i) => (
                <div key={i} className={`flex flex-col gap-2 ${m.role === "user" ? "items-end" : "items-start"}`}>
                  <div className={`break-words rounded-2xl text-[13.5px] leading-relaxed ${m.role === "user" ? "max-w-[85%] whitespace-pre-wrap rounded-br-md bg-[#026f9b] px-3.5 py-2 text-white" : "w-full rounded-bl-md border border-slate-200 bg-white px-3.5 py-3 text-slate-700 shadow-sm"}`}>{m.role === "user" ? m.content : <Answer text={m.content} links={(m.actions ?? []).filter((a): a is Extract<Action, { kind: "link" }> => a.kind === "link")} onOpen={() => setOpen(false)} />}</div>
                  {m.role === "assistant" && (
                    <button type="button" onClick={() => void copyAnswer(i, m.content)} className="-mt-1 inline-flex items-center gap-1 px-1 text-[11px] font-semibold text-slate-400 hover:text-[#026f9b]">
                      {copiedAt === i ? <Check className="size-3" aria-hidden="true" /> : <Copy className="size-3" aria-hidden="true" />}{copiedAt === i ? "Copied" : "Copy"}
                    </button>
                  )}
                  {m.actions?.some((a) => a.kind !== "ask") && (
                    <div className="flex max-w-[92%] flex-wrap gap-2">
                      {m.actions.filter((a): a is Exclude<Action, { kind: "ask" }> => a.kind !== "ask").map((a, j) => a.kind === "export"
                        ? <button key={j} type="button" onClick={() => downloadCsv(a.name, a.head, a.rows)} className="inline-flex items-center gap-1.5 rounded-full bg-[#026f9b] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110"><Download className="size-3.5" aria-hidden="true" />{a.label} ({a.rows.length})</button>
                        : <Link key={j} href={a.href} onClick={() => setOpen(false)} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#026f9b] hover:border-[#026f9b]"><ExternalLink className="size-3.5" aria-hidden="true" />{a.label}</Link>)}
                    </div>
                  )}
                  {/* what to ask next, under the latest answer only */}
                  {i === msgs.length - 1 && !busy && m.actions?.some((a) => a.kind === "ask") && (
                    <div className="flex max-w-[92%] flex-col items-start gap-1.5">
                      {m.actions.filter((a) => a.kind === "ask").map((a) => (
                        <button key={a.label} type="button" onClick={() => void send(a.label)} className="rounded-2xl border border-[#c0e4f3] bg-[#f3f9fd] px-3.5 py-1.5 text-left text-xs font-medium text-[#026f9b] hover:border-[#026f9b]">{a.label}</button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {busy && <div className="w-fit rounded-2xl bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500" role="status">Thinking…</div>}
              {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
              <div ref={end} />
            </div>
            )}

            {mode === "ask" && <form onSubmit={submit} className="shrink-0 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 sm:px-4">
              <div className="flex items-end gap-1.5 rounded-3xl border border-slate-200 bg-white py-1 pl-2 pr-1 shadow-sm transition focus-within:border-[#0294ce] focus-within:ring-2 focus-within:ring-[#0294ce]/20">
              <textarea
                ref={input}
                rows={1}
                maxLength={4000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text); } }}
                placeholder={voice.listening ? "Listening… speak now" : voice.transcribing ? "Understanding what you said…" : "Ask a question…"}
                aria-label="Your question"
                className="block min-w-0 flex-1 resize-none self-center border-0 bg-transparent px-2 py-1 text-sm [scrollbar-width:none] text-slate-900 outline-none placeholder:text-slate-400 focus:!shadow-none"
              />
              <div className="flex shrink-0 items-center gap-1">
              {voice.supported && (
                <button type="button" aria-pressed={voice.listening} aria-label={voice.listening ? "Stop and send" : "Speak your question"} title={voice.listening ? "Stop and send" : "Speak your question (English, Hindi or Telugu)"} disabled={busy || voice.transcribing}
                  onClick={() => (voice.listening ? voice.stop() : void voice.start())}
                  className={`relative grid size-8 shrink-0 place-items-center rounded-full border transition disabled:opacity-60 ${voice.listening ? "border-[#e53a35] bg-[#fce0df] text-[#ac2c28]" : "border-slate-200 bg-white text-[#026f9b] hover:border-[#026f9b]"}`}>
                  {voice.listening && <span className="absolute inset-0 animate-ping rounded-full bg-[#e53a35]/25" aria-hidden="true" />}
                  {voice.transcribing ? <Loader2 className="relative size-4 animate-spin" aria-hidden="true" /> : <Mic className="relative size-4" aria-hidden="true" />}
                </button>
              )}
              <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="grid size-8 shrink-0 place-items-center rounded-full bg-[#026f9b] text-white shadow-sm shadow-sky-900/20 transition hover:bg-[#014a67] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0294ce] disabled:bg-[#c0e4f3] disabled:shadow-none"><ArrowUp className="size-4" strokeWidth={2.5} aria-hidden="true" /></button>
              </div>
              </div>
              <p className="mt-1 text-center text-[10.5px] text-slate-400">Uses AI. Check important answers.</p>
            </form>}
          </aside>
        </>,
        document.body
      )}
    </>
  );
}
