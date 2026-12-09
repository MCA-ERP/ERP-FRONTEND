"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/supabase/client";
import { API_BASE } from "@/lib/api";

/** Signed-in people are signed out after this long without touching the page. */
export const IDLE_MINUTES = 5;
const KEY = "mca:last-activity";
const EVENTS = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart", "wheel"] as const;

/**
 * Signs the person out after five idle minutes, on every portal. Activity in any open tab counts for all of them
 * (the time is kept in the browser's storage), and a laptop that slept past the limit is signed out the moment it wakes.
 */
export function IdleSignOut() {
  useEffect(() => {
    const mark = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* storage blocked: this tab still counts its own time */ } };
    let last = Date.now();
    let ending = false;
    // at most one write a second, so moving the mouse costs nothing
    let throttled = 0;
    const touch = () => {
      const now = Date.now();
      if (now - throttled < 1000) return;
      throttled = now;
      last = now;
      mark();
    };
    const lastSeen = () => { try { return Math.max(last, Number(localStorage.getItem(KEY)) || 0); } catch { return last; } };

    const check = async () => {
      if (ending || Date.now() - lastSeen() < IDLE_MINUTES * 60_000) return;
      const { data } = await supabase.auth.getSession();
      if (!data.session) { last = Date.now(); mark(); return; } // nobody is signed in: nothing to end
      ending = true;
      await fetch(`${API_BASE}/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` }, signal: AbortSignal.timeout(5_000) }).catch(() => undefined);
      await supabase.auth.signOut().catch(() => undefined);
      window.location.replace("/login?signedout=idle");
    };

    mark();
    for (const e of EVENTS) window.addEventListener(e, touch, { passive: true });
    const onShow = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onShow);
    const timer = window.setInterval(() => void check(), 15_000);
    return () => {
      for (const e of EVENTS) window.removeEventListener(e, touch);
      document.removeEventListener("visibilitychange", onShow);
      window.clearInterval(timer);
    };
  }, []);
  return null;
}
