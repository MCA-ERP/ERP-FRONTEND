"use client";

import { Children, Fragment, isValidElement, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent, ReactElement, ReactNode, SelectHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";

/**
 * A drop-in for `<select>`: the same props and `<option>` children. A short list stays an ordinary dropdown; a long one
 * (more than SEARCH_FROM choices) opens with a search box, and with Class and Section filters when the choices name a
 * class, so one person can be found among thousands. A picker of records (school, student, staff...) is always
 * searchable, and options that carry `data-status` add a status filter.
 */
const SEARCH_FROM = 10;
const SHOWN = 100;
const RECORD = /^(school|student|child|staff|teacher|parent|employee|member|applicant|application|route|vehicle|item|book|branch)\b/i;
const statusName = (s: string) => (s === "suspended" ? "Inactive" : s.charAt(0).toUpperCase() + s.slice(1));

interface Choice { value: string; label: string; disabled: boolean; klass: string; section: string; status: string }

const textOf = (node: ReactNode): string => {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return isValidElement(node) ? textOf((node as ReactElement<{ children?: ReactNode }>).props.children) : "";
};
// "Class 7 B" or "Class Nursery A" anywhere in the label
const CLASS = /\bClass\s+([A-Za-z0-9]+)(?:[\s-]+([A-Z]))?(?=$|\s*[·,)(|—–]|\s+-)/;
function choicesOf(children: ReactNode, out: Choice[] = []): Choice[] {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<{ children?: ReactNode; value?: string | number; disabled?: boolean; "data-status"?: string }>;
    if (el.type === "option") {
      const label = textOf(el.props.children);
      const found = CLASS.exec(label);
      out.push({ value: String(el.props.value ?? label), label, disabled: !!el.props.disabled, klass: found?.[1] ?? "", section: found?.[2] ?? "", status: statusName(el.props["data-status"] ?? "") });
    } else if (el.type === Fragment || el.type === "optgroup") choicesOf(el.props.children, out);
  });
  return out;
}
const sorted = (list: string[]) => [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

/** `searchable` keeps the search box even for a short list. */
export function SearchSelect({ children, searchable, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { searchable?: boolean }) {
  const choices = useMemo(() => choicesOf(children), [children]);
  const record = RECORD.test(props["aria-label"] ?? "") || choices.some((c) => c.status);
  if (choices.length <= SEARCH_FROM && !record && !searchable) return <select {...props}>{children}</select>;
  return <Searchable {...props} choices={choices} />;
}

function Searchable({ choices, value, onChange, className = "", disabled, required, id, name, title, "aria-label": ariaLabel }: SelectHTMLAttributes<HTMLSelectElement> & { choices: Choice[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [klass, setKlass] = useState("");
  const [section, setSection] = useState("");
  const [status, setStatus] = useState("");
  const [active, setActive] = useState(0);
  const [at, setAt] = useState({ top: 0, left: 0, width: 320, height: 360 });
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // a select with no value shows its first choice, as the browser does
  const current = choices.find((c) => c.value === String(value ?? "")) ?? (value === undefined ? choices[0] : undefined);

  const place = () => {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.min(Math.max(r.width, 320), window.innerWidth - 16);
    const below = window.innerHeight - r.bottom - 12; const above = r.top - 12;
    const down = below >= 280 || below >= above;
    const height = Math.max(220, Math.min(400, down ? below : above));
    setAt({ top: down ? r.bottom + 4 : Math.max(8, r.top - height - 4), left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width, height });
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { const t = e.target as Node; if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false); };
    const moved = (e: Event) => { if (!panel.current?.contains(e.target as Node)) place(); };
    // capture: a dialog stops the event before it reaches the document
    document.addEventListener("mousedown", away, true);
    window.addEventListener("scroll", moved, true);
    window.addEventListener("resize", moved);
    return () => { document.removeEventListener("mousedown", away, true); window.removeEventListener("scroll", moved, true); window.removeEventListener("resize", moved); };
  }, [open]);

  const withClass = choices.filter((c) => c.klass).length >= choices.length / 2;
  const classes = withClass ? sorted(choices.map((c) => c.klass)) : [];
  const sections = withClass ? sorted(choices.filter((c) => !klass || c.klass === klass).map((c) => c.section)) : [];
  const statuses = sorted(choices.map((c) => c.status));
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = choices.filter((c) => (!klass || c.klass === klass) && (!section || c.section === section) && (!status || c.status === status) && words.every((w) => c.label.toLowerCase().includes(w)));
  const list = found.slice(0, SHOWN);

  const show = () => { if (disabled) return; setQuery(""); setActive(0); place(); setOpen(true); };
  const close = () => { setOpen(false); button.current?.focus(); };
  const pick = (c: Choice) => {
    if (c.disabled) return;
    const target = { value: c.value, name: name ?? "" };
    onChange?.({ target, currentTarget: target } as unknown as ChangeEvent<HTMLSelectElement>);
    close();
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((n) => Math.min(n + 1, list.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((n) => Math.max(n - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (list[active]) pick(list[active]); }
  };
  useEffect(() => { panel.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" }); }, [active]);
  const filter = "rounded-lg border border-slate-200 bg-white px-2 py-1 text-[12px] text-slate-900";

  return (
    <>
      <span className={`relative ${/(^|\s)(w-full|flex-1)(\s|$)/.test(className) && !/(^|\s)max-w-(?!full)/.test(className) ? "flex w-full" : "inline-flex"} min-w-0 max-w-full align-middle [&>button]:w-full`}>
        {required && <input tabIndex={-1} aria-hidden="true" required value={current?.value ?? ""} onChange={() => undefined} className="pointer-events-none absolute inset-0 opacity-0" />}
        <button ref={button} type="button" id={id} title={title} disabled={disabled} aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} onClick={() => (open ? setOpen(false) : show())} onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); show(); } }}
          className={`${className} flex items-center justify-between gap-2 text-left ${disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}>
          <span className="truncate">{current?.label || "Select…"}</span>
          {!className.includes("appearance-none") && <ChevronDown className="size-3.5 shrink-0 text-slate-500" aria-hidden="true" />}
        </button>
      </span>
      {open && typeof document !== "undefined" && createPortal(
        <div ref={panel} style={{ top: at.top, left: at.left, width: at.width, maxHeight: at.height }} className="fixed z-[100] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-2xl">
          <div className="space-y-2 border-b border-slate-100 p-2">
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5"><Search className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <input autoFocus type="search" aria-label="Search" placeholder="Type to search…" value={query} onKeyDown={key} onChange={(e) => { setQuery(e.target.value); setActive(0); }} className="w-full bg-transparent text-[13px] text-slate-900 outline-none" />
            </label>
            {classes.length > 0 && (classes.length > 1 || sections.length > 1) && (
              <div className="flex flex-wrap gap-2">
                <select aria-label="Class" value={klass} onChange={(e) => { setKlass(e.target.value); setSection(""); setActive(0); }} className={filter}><option value="">All classes</option>{classes.map((c) => <option key={c} value={c}>Class {c}</option>)}</select>
                <select aria-label="Section" value={section} onChange={(e) => { setSection(e.target.value); setActive(0); }} className={filter}><option value="">All sections</option>{sections.map((s) => <option key={s} value={s}>Section {s}</option>)}</select>
              </div>
            )}
            {statuses.length > 0 && (
              <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setActive(0); }} className={filter}><option value="">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{s}</option>)}</select>
            )}
          </div>
          <ul role="listbox" className="min-h-0 flex-1 overflow-y-auto py-1">
            {!list.length && <li className="px-3 py-3 text-[13px] text-slate-500">Nothing matches.</li>}
            {list.map((c, i) => (
              <li key={`${c.value}:${i}`} role="option" aria-selected={c.value === current?.value}>
                <button type="button" disabled={c.disabled} data-active={i === active} onMouseEnter={() => setActive(i)} onClick={() => pick(c)} className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-slate-900 disabled:opacity-50 ${i === active ? "bg-[#f3f9fd]" : ""}`}>
                  <span className="min-w-0 flex-1 break-words">{c.label}</span>
                  {c.value === current?.value && <Check className="size-3.5 shrink-0 text-[#026f9b]" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
          <p className="border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-500">{found.length > SHOWN ? `Showing ${SHOWN} of ${found.length}. Type to narrow the list.` : `${found.length} of ${choices.length}`}</p>
        </div>,
        document.body,
      )}
    </>
  );
}
