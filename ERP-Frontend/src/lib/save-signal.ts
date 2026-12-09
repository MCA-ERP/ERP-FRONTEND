/**
 * Tells the screen that something was saved, so a form that has no message of its own still gets a toast.
 * A page that shows its own message always wins: nobody sees two toasts for one save.
 */

/** Long enough for the page to show its own message first. */
export const WAIT_MS = 700;

// requests that send data but save nothing the person would call a save: the assistant, "mark as read",
// checks and previews, connection tests, and opening a payment window
const QUIET: RegExp[] = [
  /\/assist\//,
  /\/auth\/(login|logout|verify)/,
  /\/(read|seen|view|test|test-email|renewal-preview|eligibility|locate)$/,
  /\/custom\/(run|saved\/[^/]+\/run)$/,
  /\/(orders?|payments|billing)\/verify$/,
  /\/payments\/order$|\/parent\/(fees\/orders|wallet\/order)$|\/billing\/invoices\/[^/]+\/order$|\/parent-pay\/start$/,
];
const SENDS = /\/(remind|reminders|send|resend|notify|email|ask|ask-reason|ask-consent|trial-alert|code)$/;

/** The words for a save, or null when the request is not one. */
export function savedText(method: string, url: string): string | null {
  const path = url.split("?")[0];
  const verb = method.toUpperCase();
  if (verb === "GET" || verb === "HEAD" || QUIET.some((q) => q.test(path))) return null;
  if (verb === "DELETE") return "Removed.";
  return SENDS.test(path) ? "Sent." : "Saved.";
}

type Listener = (text: string | null) => void;
let listener: Listener | null = null;
let pageToastAt = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

/** The one corner toast listens here: a text to show, or null to step aside. */
export function onSaved(fn: Listener): () => void {
  listener = fn;
  return () => {
    if (listener === fn) listener = null;
  };
}

// dialogs listen here: told once every save in progress has finished and all of them worked
const doneListeners = new Set<() => void>();
let pending = 0;
let failed = false;
let doneTimer: ReturnType<typeof setTimeout> | undefined;

/** Call fn after the saves now running have all succeeded. Returns a function that stops listening. */
export function onSavesDone(fn: () => void): () => void {
  doneListeners.add(fn);
  return () => {
    doneListeners.delete(fn);
  };
}

/** A page is showing its own message. */
export function pageToastShown(): void {
  pageToastAt = Date.now();
  clearTimeout(timer);
  listener?.(null);
}

/** Call when a request starts; call what it returns with whether it worked. */
export function saving(method: string, url: string): (worked: boolean) => void {
  const text = savedText(method, url);
  if (!text) return () => undefined;
  const started = Date.now();
  clearTimeout(timer); // several requests for one save give one toast, after the last
  clearTimeout(doneTimer);
  if (!pending) failed = false;
  pending++;
  return (worked) => {
    pending--;
    if (!worked) failed = true;
    if (!pending && !failed) doneTimer = setTimeout(() => doneListeners.forEach((fn) => fn()), 250);
    clearTimeout(timer);
    if (!worked) return; // the page shows the error
    timer = setTimeout(() => {
      if (pageToastAt < started) listener?.(text);
    }, WAIT_MS);
  };
}
