"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { btnGhost, btnPrimary, inputCls } from "./ui";

/** The app's own message, question and text pop-ups, in place of the browser's grey ones. */
type Ask = { id: number; kind: "alert" | "confirm" | "prompt"; message: string; value: string; done: (answer: string | null) => void };

let queue: Ask[] = [];
let count = 0;
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((w) => w());
const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };

function open(kind: Ask["kind"], message: string, value = ""): Promise<string | null> {
  return new Promise((done) => {
    queue = [...queue, { id: ++count, kind, message, value, done }];
    tell();
  });
}

export const showAlert = async (message: string): Promise<void> => { await open("alert", message); };
export const askConfirm = async (message: string): Promise<boolean> => (await open("confirm", message)) !== null;
/** The text typed, or null when cancelled. */
export const askText = (message: string, value = ""): Promise<string | null> => open("prompt", message, value);

function Box({ ask }: { ask: Ask }) {
  const [text, setText] = useState(ask.value);
  const box = useRef<HTMLFormElement>(null);
  const answer = (a: string | null) => {
    queue = queue.filter((q) => q.id !== ask.id);
    tell();
    ask.done(a);
  };
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>("[data-first]")?.focus();
    return () => before?.focus?.();
  }, []);
  const submit = (e: FormEvent) => { e.preventDefault(); e.stopPropagation(); answer(text); };
  const title = ask.kind === "alert" ? "Notice" : ask.kind === "confirm" ? "Please confirm" : "Enter details";
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <form ref={box} role="alertdialog" aria-modal="true" aria-label={title} onSubmit={submit}
        onKeyDown={(e) => {
          // Escape closes this pop-up only, not the form underneath it
          if (e.key === "Escape") { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); answer(null); return; }
          if (e.key !== "Tab") return;
          const all = [...(box.current?.querySelectorAll<HTMLElement>("input,button") ?? [])];
          const edge = e.shiftKey ? all[0] : all[all.length - 1];
          if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0])?.focus(); }
        }}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-white/60 bg-white/90 shadow-2xl backdrop-blur-xl">
        <div className="h-1.5 bg-mca-blue" />
        <div className="space-y-3 px-6 py-5">
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">{ask.message}</p>
          {ask.kind === "prompt" && <input data-first className={inputCls} aria-label={ask.message} value={text} onChange={(e) => setText(e.target.value)} />}
        </div>
        <div className="flex justify-end gap-2 px-6 pb-5">
          {ask.kind !== "alert" && <button type="button" className={btnGhost} onClick={() => answer(null)}>Cancel</button>}
          <button type="submit" data-first={ask.kind === "prompt" ? undefined : true} className={`${btnPrimary} min-w-[5.5rem]`}>OK</button>
        </div>
      </form>
    </div>,
    document.body
  );
}

export function DialogHost() {
  const first = useSyncExternalStore(watch, () => queue[0], () => undefined);
  return first ? <Box key={first.id} ask={first} /> : null;
}
