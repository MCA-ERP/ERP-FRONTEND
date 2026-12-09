"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/supabase/client";
import { API_BASE } from "@/lib/api";

/** Signed-in people are signed out after this long without touching the page. */
export const IDLE_MINUTES = 10;
/** While someone is working, the server is told so now and then: a page they only read makes no requests of its own. */
const PING_EVERY_MS = 2 * 60_000;
const KEY = "mca:last-activity";
const EVENTS = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart", "wheel"] as const;

/**
 * Signs the person out after ten idle minutes, on every portal. Activity in any open tab counts for all of them
 * (the time is kept in the browser's storage), and a laptop that slept past the limit is signed out the moment it wakes.
 */
export function IdleSignOut() {
  useEffect(() => {
    const mark = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* storage blocked: this tab still counts its own time */ } };
    let last = Date.now();
    let ending = false;
    let pinged = 0;
    // at most one write a second, so moving the mouse costs nothing
    let throttled = 0;
    const touch = () => {
      const now = Date.now();
      if (now - throttled < 1000) return;
      throttled = now;
      last = now;
      mark();
      void keepAlive(now);
    };
    // without this, an open page that is only being read would be ended by the server's own idle timer
    const keepAlive = async (now: number) => {
      if (ending || now - pinged < PING_EVERY_MS) return;
      pinged = now;
      const { data } = await supabase.auth.getSession();
      if (data.session) void fetch(`${API_BASE}/auth/me`, { headers: { Authorization: `Bearer ${data.session.access_token}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) }).catch(() => undefined);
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
    for (const e of EVENTS) window.addEventListener(e, touch, { passive: true, capture: true });
    const onShow = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onShow);
    const timer = window.setInterval(() => void check(), 15_000);
    return () => {
      for (const e of EVENTS) window.removeEventListener(e, touch, { capture: true });
      document.removeEventListener("visibilitychange", onShow);
      window.clearInterval(timer);
    };
  }, []);
  return null;
}
