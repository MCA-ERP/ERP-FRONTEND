"use client";

import { useEffect, useRef } from "react";

/**
 * Repeats `task` about every `ms` milliseconds while the page is on screen. A hidden tab makes no calls and catches up
 * when it is shown again; a run never starts before the last one has finished; and each gap differs a little, so that
 * thousands of open browsers do not all call at the same moment. The first load is the caller's own.
 */
export function usePoll(task: () => unknown, ms: number, active = true) {
  const latest = useRef(task);
  useEffect(() => {
    latest.current = task;
  });
  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let running = false;
    let last = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const run = async () => {
      if (running || document.hidden) return;
      running = true;
      last = Date.now();
      try {
        await latest.current();
      } catch {
        // the task reports its own errors; the next round tries again
      } finally {
        running = false;
      }
    };
    const schedule = () => {
      timer = setTimeout(async () => {
        await run();
        if (!stopped) schedule();
      }, ms * (0.9 + Math.random() * 0.2));
    };
    const shown = () => {
      if (!document.hidden && Date.now() - last >= ms) void run();
    };
    schedule();
    document.addEventListener("visibilitychange", shown);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", shown);
    };
  }, [ms, active]);
}
