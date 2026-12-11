"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { Children, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { onSaved, pageToastShown } from "@/lib/save-signal";
import { MENU } from "@/app/super-admin/s/menu";

/** How long a "saved" toast stays on screen. */
const SHOWN_MS = 4000;

// every toast goes into one corner of the screen, so two of them stack instead of covering each other
let stack: HTMLDivElement | null = null;
function corner(): HTMLDivElement {
  if (!stack?.isConnected) {
    stack = document.createElement("div");
    stack.className = "pointer-events-none fixed right-4 top-4 z-[1000] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 print:hidden";
    document.body.appendChild(stack);
  }
  return stack;
}

/** A message that clears itself when its toast leaves, so saving the same thing again shows it again. */
export function useFlash<T>(empty: T) {
  const [value, setValue] = useState<T>(empty);
  const [first] = useState(empty);
  useEffect(() => {
    if (value === first) return;
    const t = setTimeout(() => setValue(first), SHOWN_MS);
    return () => clearTimeout(t);
  }, [value, first]);
  return [value, setValue] as const;
}

// a few pages report a problem through the same message ("Choose a file first."): those must not wear a green tick
const PROBLEM = /^(Choose|Upload|The file|No lines|Could not)\b/;

/** After adding something, the page where it can be checked: the list beside the add page, in the same submenu. */
function whereToLook(): string | null {
  const [, area, module, section] = window.location.pathname.split("/");
  if (area !== "super-admin") return null;
  const here = new URLSearchParams(window.location.search).get("tab");
  const pages = MENU[module]?.sections.find((x) => x.key === section)?.pages;
  if (!pages || !here || !/^(add|new|bulk|register)/.test(here)) return null;
  const list = pages.find((p) => !/^(add|new|bulk|register|application|approval)/.test(p.key));
  return list ? `/super-admin/${module}/${section}?tab=${list.key}` : null;
}

function Card({ children, problem, open }: { children: ReactNode; problem: boolean; open?: string | null }) {
  const router = useRouter();
  const Icon = problem ? CircleAlert : CircleCheck;
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGone(true), SHOWN_MS);
    return () => clearTimeout(t);
  }, []);
  if (gone || typeof document === "undefined") return null;
  return createPortal(
    <div role="status" className={`${problem ? "border-l-amber-500" : "border-l-emerald-500"} pointer-events-auto flex items-start gap-2.5 rounded-xl border border-l-4 border-slate-200 bg-white px-3.5 py-3 text-left text-[13.5px] font-medium text-slate-900 shadow-lg`}>
      <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${problem ? "text-amber-600" : "text-emerald-600"}`} />
      <div className="min-w-0 flex-1 break-words">{children}{open && <button type="button" className="mt-1 block cursor-pointer text-[12.5px] font-semibold text-[#026f9b] hover:underline" onClick={() => { setGone(true); router.push(open); }}>Open</button>}</div>
      <button type="button" aria-label="Close message" className="shrink-0 cursor-pointer rounded text-slate-400 hover:text-slate-700" onClick={() => setGone(true)}>
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>,
    corner(),
  );
}

/** For forms with no message of their own: sits in the root layout and speaks when a save goes through. */
export function SaveToaster() {
  const [shown, setShown] = useState<{ text: string; n: number; open: string | null } | null>(null);
  useEffect(() => onSaved((text) => setShown((was) => (text ? { text, n: (was?.n ?? 0) + 1, open: whereToLook() } : null))), []);
  return shown ? <Card key={shown.n} problem={false} open={shown.open}>{shown.text}</Card> : null;
}

/** The message after something is saved, sent or deleted. Errors are not toasts: they stay on the page until dealt with. */
export function Toast({ children }: { children: ReactNode }) {
  // a new message is a new toast, with its own few seconds
  const key = Children.toArray(children).filter((c) => typeof c === "string" || typeof c === "number").join("");
  useEffect(() => pageToastShown(), [key]);
  return <Card key={key} problem={PROBLEM.test(key)}>{children}</Card>;
}
