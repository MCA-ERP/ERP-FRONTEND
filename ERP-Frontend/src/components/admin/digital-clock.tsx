"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import { nearestCity } from "@/lib/nearest-city";

// one tick a second, shared; the server renders no time, so the first paint never disagrees with the browser's
const subscribe = (tick: () => void) => {
  const timer = window.setInterval(tick, 1000);
  return () => window.clearInterval(timer);
};
const second = () => Math.floor(Date.now() / 1000);

// 12 or 24 hour is remembered in this browser
const KEY = "mca-clock-format";
const CHANGED = "mca-clock-format-changed";
const onFormat = (changed: () => void) => {
  window.addEventListener(CHANGED, changed);
  window.addEventListener("storage", changed);
  return () => { window.removeEventListener(CHANGED, changed); window.removeEventListener("storage", changed); };
};
let chosen: "12" | "24" | null = null; // keeps the choice when the browser blocks storage
const readFormat = (): "12" | "24" => {
  try { return window.localStorage.getItem(KEY) === "24" ? "24" : window.localStorage.getItem(KEY) === "12" ? "12" : chosen ?? "12"; } catch { return chosen ?? "12"; }
};
const setFormat = (f: "12" | "24") => {
  chosen = f;
  try { window.localStorage.setItem(KEY, f); } catch { /* storage is blocked: the choice lasts until reload */ }
  window.dispatchEvent(new Event(CHANGED));
};

const ROW = 20; // height of one number on a wheel
const BLUE = "#0294CE"; // Class Blue, the theme colour

/** One wheel of a combination lock: the number in the window, with the one before and after it curving away. */
function Wheel({ value, size }: { value: number; size: number }) {
  const around = [-2, -1, 0, 1, 2].map((step) => (((value + step) % size) + size) % size);
  return (
    <span className="relative block w-[22px] overflow-hidden rounded-md border border-[#E5E7EB] bg-white" style={{ height: ROW * 3 }} aria-hidden="true">
      <span key={value} className="mca-wheel block" style={{ "--row": `${ROW}px` } as CSSProperties}>
        {around.map((n, i) => (
          <span key={i} className={`flex items-center justify-center font-extrabold leading-none tabular-nums ${i === 2 ? "text-[15px] text-[#026F9B]" : "text-[11px] text-slate-400"}`} style={{ height: ROW }}>{n}</span>
        ))}
      </span>
      {/* the curve of the wheel */}
      <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(17,24,39,0.14),rgba(255,255,255,0.55)_28%,transparent_40%,transparent_60%,rgba(255,255,255,0.55)_72%,rgba(17,24,39,0.14))]" />
    </span>
  );
}

/** ISO week number: weeks start on Monday and week 1 holds the first Thursday. */
function weekOf(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  return Math.ceil(((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
}

const CITY_KEY = "mca-city";
const saved = () => { try { return window.localStorage.getItem(CITY_KEY) ?? ""; } catch { return ""; } };

/**
 * The city the person is in, from the browser's location. The browser asks them first: only after they press
 * "Show my city", and on later visits it is read without asking again. The position stays in the browser.
 */
function useCity() {
  const [city, setCity] = useState("");
  const [state, setState] = useState<"ask" | "finding" | "off">("ask");
  const find = () => {
    if (!navigator.geolocation) return setState("off");
    setState("finding");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const name = nearestCity(coords.latitude, coords.longitude);
        if (!name) return setState("off");
        setCity(name);
        try { window.localStorage.setItem(CITY_KEY, name); } catch { /* private window: found again next time */ }
      },
      () => setState("off"),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 30 * 60_000 },
    );
  };
  useEffect(() => {
    const status = navigator.permissions?.query({ name: "geolocation" });
    void status?.then((p) => {
      if (p.state === "granted") { setCity(saved()); find(); }
      else if (p.state === "denied") setState("off");
    });
  }, []); // once, when the clock appears
  return { city, state, find };
}

/** The date and time on a main dashboard, in the MCA theme colour. Slim, so it sits on one line with the greeting. */
export function DigitalClock() {
  const at = useSyncExternalStore(subscribe, second, () => 0);
  const format = useSyncExternalStore(onFormat, readFormat, () => "12" as const);
  const { city, state, find } = useCity();
  if (!at) return <div className="h-[60px] w-[330px] max-w-full" />;
  const now = new Date(at * 1000);
  const hours = format === "24" ? now.getHours() : now.getHours() % 12 || 12;
  const half = now.getHours() < 12 ? "AM" : "PM";
  const dayOfYear = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86_400_000);
  const parts = [
    { label: "Hours", value: hours, tens: format === "24" ? 3 : 2 },
    { label: "Minutes", value: now.getMinutes(), tens: 6 },
    { label: "Seconds", value: now.getSeconds(), tens: 6 },
  ];
  const spoken = `${hours}:${String(now.getMinutes()).padStart(2, "0")}${format === "12" ? ` ${half}` : ""}`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[#111827]">
      <div className="border-[#bae6fd] pr-1 lg:border-l lg:pl-5">
        <p className="text-[13px] font-bold leading-5">{now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", year: "numeric" })}</p>
        <p className="text-[11px] leading-4 text-slate-500">
          {city ? <><span className="font-semibold text-slate-700">{city}</span> · </> : state === "off" ? null : <><button type="button" onClick={find} disabled={state === "finding"} className="font-semibold text-[#026F9B] underline-offset-2 hover:underline">{state === "finding" ? "Finding your city…" : "Show my city"}</button> · </>}
          Week {weekOf(now)} · Day {dayOfYear}
        </p>
      </div>
      <div className="flex items-center gap-1" role="timer" aria-label={spoken}>
        {parts.map((p, i) => (
          <div key={p.label} className="flex items-center gap-1" title={p.label}>
            {i > 0 && <span className="text-sm font-extrabold text-[#0294CE]" aria-hidden="true">:</span>}
            <div className="relative flex gap-px">
              <Wheel value={Math.floor(p.value / 10)} size={p.tens} />
              <Wheel value={p.value % 10} size={10} />
              {/* the reading line across both wheels */}
              <span className="pointer-events-none absolute inset-x-0 rounded border mix-blend-multiply" style={{ top: ROW, height: ROW, background: "#DCEFF9", borderColor: BLUE }} aria-hidden="true" />
            </div>
          </div>
        ))}
        {/* AM or PM is part of the time, so it sits beside the numbers; the width stays when it is hidden */}
        <span className="w-7 text-center text-[12px] font-extrabold text-[#026F9B]">{format === "12" ? half : ""}</span>
      </div>
      <div role="group" aria-label="Time format" className="flex rounded-full border border-[#E5E7EB] bg-white p-0.5">
        {(["12", "24"] as const).map((f) => (
          <button key={f} type="button" aria-pressed={format === f} onClick={() => setFormat(f)} className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold leading-4 transition ${format === f ? "bg-[#0294CE] text-white" : "text-slate-600 hover:text-slate-900"}`}>{f}h</button>
        ))}
      </div>
    </div>
  );
}
