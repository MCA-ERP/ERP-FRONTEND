"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Calendar, X } from "lucide-react";

export interface WheelDatePickerProps {
  value?: string;
  defaultValue?: string;
  onChange?: (e: { target: { value: string; name?: string } }) => void;
  name?: string;
  id?: string;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  title?: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ITEM_H = 38;
const VISIBLE_ROWS = 5;
const PAD_ITEMS = 2; // (VISIBLE_ROWS - 1) / 2

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function toIso(y: number, m: number, d: number): string {
  return `${y}-${pad2(m + 1)}-${pad2(d)}`;
}

function parseIso(iso: string | undefined): { y: number; m: number; d: number } | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  if (m < 0 || m > 11 || d < 1 || d > 31) return null;
  return { y, m, d };
}

function daysInMonth(y: number, m: number): number {
  return new Date(y, m + 1, 0).getDate();
}

function formatTriggerLabel(iso: string): string {
  const p = parseIso(iso);
  if (!p) return "";
  const now = new Date();
  if (p.y === now.getFullYear() && p.m === now.getMonth() && p.d === now.getDate()) {
    return `Today · ${p.d} ${MONTHS[p.m]} ${p.y}`;
  }
  const wd = WEEKDAYS[new Date(p.y, p.m, p.d).getDay()];
  return `${wd}, ${p.d} ${MONTHS[p.m]} ${p.y}`;
}

interface WheelColumnProps {
  items: { key: string | number; label: string }[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  widthClass?: string;
  ariaLabel: string;
}

function WheelColumn({ items, selectedIndex, onSelect, widthClass = "flex-1", ariaLabel }: WheelColumnProps) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const programmatic = useRef(false);

  // Keep scroll position synced when selectedIndex changes externally
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const targetTop = Math.max(0, selectedIndex) * ITEM_H;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      programmatic.current = true;
      el.scrollTo({ top: targetTop, behavior: "smooth" });
      const t = setTimeout(() => {
        programmatic.current = false;
      }, 240);
      return () => clearTimeout(t);
    }
  }, [selectedIndex]);

  // Initial snap without animation on mount
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.scrollTop = Math.max(0, selectedIndex) * ITEM_H;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScroll = () => {
    if (programmatic.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const idx = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ITEM_H)));
      if (idx !== selectedIndex) onSelect(idx);
    }, 75);
  };

  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={ariaLabel}
      onScroll={handleScroll}
      style={{ height: ITEM_H * VISIBLE_ROWS }}
      className={`relative overflow-y-auto scroll-smooth snap-y snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${widthClass}`}
    >
      <div style={{ height: ITEM_H * PAD_ITEMS }} aria-hidden="true" />
      {items.map((item, idx) => {
        const dist = Math.abs(idx - selectedIndex);
        const active = dist === 0;
        return (
          <button
            key={item.key}
            type="button"
            role="option"
            aria-selected={active}
            onClick={() => {
              onSelect(idx);
              ref.current?.scrollTo({ top: idx * ITEM_H, behavior: "smooth" });
            }}
            style={{ height: ITEM_H }}
            className={`flex w-full snap-center items-center justify-center whitespace-nowrap px-2 transition-colors ${
              active
                ? "text-[16px] font-semibold text-slate-900"
                : dist === 1
                  ? "text-[14px] font-normal text-slate-500 hover:text-slate-700"
                  : "text-[13px] font-normal text-slate-400 hover:text-slate-600"
            }`}
          >
            {item.label}
          </button>
        );
      })}
      <div style={{ height: ITEM_H * PAD_ITEMS }} aria-hidden="true" />
    </div>
  );
}

/**
 * Drop-in replacement for `<input type="date">` using an iOS-style scroll-wheel drum picker.
 */
export function WheelDatePicker({
  value,
  defaultValue,
  onChange,
  name,
  id,
  min,
  max,
  required,
  disabled,
  readOnly,
  className = "",
  placeholder = "Select date",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  title,
}: WheelDatePickerProps) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? "");
  const current = isControlled ? (value ?? "") : internal;

  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 300 });

  const today = useMemo(() => new Date(), []);
  const minParsed = useMemo(() => parseIso(min), [min]);
  const maxParsed = useMemo(() => parseIso(max), [max]);
  const minYear = minParsed ? minParsed.y : 1940;
  const maxYear = maxParsed ? maxParsed.y : Math.max(2040, today.getFullYear() + 15);

  const initialDraft = useMemo(() => {
    const p = parseIso(current);
    if (p) return p;
    return { y: Math.min(maxYear, Math.max(minYear, today.getFullYear())), m: today.getMonth(), d: today.getDate() };
  }, [current, maxYear, minYear, today]);

  const [draft, setDraft] = useState(initialDraft);

  const commit = useCallback(
    (nextIso: string) => {
      if (!isControlled) setInternal(nextIso);
      onChange?.({ target: { value: nextIso, name } });
    },
    [isControlled, name, onChange]
  );

  const openPicker = () => {
    if (disabled || readOnly) return;
    setDraft(initialDraft);
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const popH = 290;
      const popW = 310;
      const spaceBelow = window.innerHeight - rect.bottom;
      const top = spaceBelow >= popH + 12 ? rect.bottom + 6 : Math.max(12, rect.top - popH - 6);
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - popW - 12));
      setCoords({ top, left, width: popW });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const years = useMemo(() => {
    const arr: { key: number; label: string }[] = [];
    for (let y = minYear; y <= maxYear; y++) arr.push({ key: y, label: String(y) });
    return arr;
  }, [minYear, maxYear]);

  const months = useMemo(() => MONTHS.map((label, idx) => ({ key: idx, label })), []);

  const maxD = daysInMonth(draft.y, draft.m);
  const clampedDay = Math.min(draft.d, maxD);

  const days = useMemo(() => {
    const arr: { key: number; label: string }[] = [];
    const nowY = today.getFullYear();
    const nowM = today.getMonth();
    const nowD = today.getDate();
    for (let d = 1; d <= maxD; d++) {
      if (draft.y === nowY && draft.m === nowM && d === nowD) {
        arr.push({ key: d, label: "Today" });
      } else {
        const wd = WEEKDAYS[new Date(draft.y, draft.m, d).getDay()];
        arr.push({ key: d, label: `${wd} ${d}` });
      }
    }
    return arr;
  }, [draft.y, draft.m, maxD, today]);

  const applyDraft = (next: { y: number; m: number; d: number }) => {
    const dMax = daysInMonth(next.y, next.m);
    const safe = { y: next.y, m: next.m, d: Math.min(next.d, dMax) };
    setDraft(safe);
    let iso = toIso(safe.y, safe.m, safe.d);
    if (min && iso < min) iso = min;
    if (max && iso > max) iso = max;
    commit(iso);
  };

  const setToday = () => {
    const t = { y: today.getFullYear(), m: today.getMonth(), d: today.getDate() };
    applyDraft(t);
    setOpen(false);
  };

  const baseTriggerCls =
    className ||
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-mca-blue focus:ring-4 focus:ring-mca-blue/15";

  return (
    <div className="relative inline-flex w-full items-center">
      {name && <input type="hidden" name={name} value={current} />}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={current}
          onChange={() => {}}
          className="pointer-events-none absolute inset-0 opacity-0"
        />
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openPicker}
        className={`${baseTriggerCls} flex items-center justify-between gap-2 text-left ${disabled ? "cursor-not-allowed bg-slate-50 text-slate-500" : "cursor-pointer"}`}
      >
        <span className={`truncate ${current ? "text-slate-900" : "text-slate-400"}`}>
          {current ? formatTriggerLabel(current) : placeholder}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {current && !required && !disabled && !readOnly && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear date"
              onClick={(e) => {
                e.stopPropagation();
                commit("");
              }}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="size-3.5" aria-hidden="true" />
            </span>
          )}
          <Calendar className="size-4 text-slate-400" aria-hidden="true" />
        </span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Select date"
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            className="fixed z-[9999] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="relative flex items-center px-3 py-2">
              {/* Center highlight band */}
              <div
                aria-hidden="true"
                style={{ height: ITEM_H, top: "50%", transform: "translateY(-50%)" }}
                className="pointer-events-none absolute inset-x-3 rounded-lg border-y border-slate-200 bg-slate-50/70"
              />
              <div className="relative z-10 flex w-full">
                <WheelColumn
                  ariaLabel="Day"
                  items={days}
                  selectedIndex={Math.max(0, clampedDay - 1)}
                  onSelect={(idx) => applyDraft({ ...draft, d: idx + 1 })}
                  widthClass="flex-[1.35]"
                />
                <WheelColumn
                  ariaLabel="Month"
                  items={months}
                  selectedIndex={draft.m}
                  onSelect={(idx) => applyDraft({ ...draft, m: idx })}
                  widthClass="flex-1"
                />
                <WheelColumn
                  ariaLabel="Year"
                  items={years}
                  selectedIndex={Math.max(0, draft.y - minYear)}
                  onSelect={(idx) => applyDraft({ ...draft, y: minYear + idx })}
                  widthClass="flex-1"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-3 py-2">
              <button
                type="button"
                onClick={setToday}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[#026f9b] hover:bg-[#dceff9]/60"
              >
                Today
              </button>
              <div className="flex items-center gap-1.5">
                {!required && current && (
                  <button
                    type="button"
                    onClick={() => {
                      commit("");
                      setOpen(false);
                    }}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/60"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!current) applyDraft(draft);
                    setOpen(false);
                  }}
                  className="rounded-lg bg-[#0294ce] px-3 py-1 text-xs font-semibold text-white hover:bg-[#026f9b]"
                >
                  Done
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
