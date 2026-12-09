/**
 * Every call to the ERP backend goes through here, so that a busy or slow server never leaves a page hanging:
 *
 * - every request has a time limit and ends with a message instead of loading for ever;
 * - at most MAX_READS reads are on the wire at once, the rest wait their turn (saving is never queued);
 * - screens that ask for the same thing at the same moment share one request;
 * - lists that hardly ever change (classes, years, subjects, plans, languages) are kept for a minute, and forgotten the
 *   moment anything is saved;
 * - a read that fails because the server is briefly unavailable is tried again, after a short random pause so that
 *   many browsers do not all return at the same instant. Saving is never repeated automatically.
 */

import { saving } from "./save-signal";

export const MAX_READS = 8;
export const READ_TIMEOUT_MS = 30_000;
export const WRITE_TIMEOUT_MS = 90_000;
const RETRY_PAUSES_MS = [600, 1800];
const RETRY_STATUS = new Set([502, 503, 504]);

export interface ApiOptions {
  /** Shown when the server cannot be reached at all. */
  unreachable?: string;
  /** Shown when the server refuses without saying why. */
  failed?: (status: number) => string;
  timeoutMs?: number;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

interface Reply {
  status: number;
  text: string;
}

// ── turns ───────────────────────────────────────────────────
let busy = 0;
const waiting: (() => void)[] = [];
function takeTurn(): Promise<void> {
  if (busy < MAX_READS) {
    busy++;
    return Promise.resolve();
  }
  return new Promise((resolve) => waiting.push(resolve));
}
function endTurn(): void {
  const next = waiting.shift();
  if (next) next(); // the turn passes straight to the next in line
  else busy--;
}

// ── one attempt ─────────────────────────────────────────────
async function send(url: string, init: RequestInit, timeoutMs: number): Promise<Reply> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const caller = init.signal;
  const cancel = () => controller.abort();
  if (caller?.aborted) cancel();
  caller?.addEventListener("abort", cancel);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    // the time limit covers the body too: a reply that stalls half way is also a hang
    return { status: res.status, text: await res.text() };
  } catch (err) {
    if (timedOut) throw new ApiError("", 408);
    throw err;
  } finally {
    clearTimeout(timer);
    caller?.removeEventListener("abort", cancel);
  }
}

const parse = (text: string): Record<string, unknown> => {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {};
  }
};

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms * (0.5 + Math.random())));

async function read(url: string, init: RequestInit, timeoutMs: number): Promise<Reply> {
  for (let attempt = 0; ; attempt++) {
    const more = attempt < RETRY_PAUSES_MS.length;
    await takeTurn();
    try {
      const reply = await send(url, init, timeoutMs);
      // planned maintenance is not going to end in a second
      if (!more || !RETRY_STATUS.has(reply.status) || parse(reply.text).code === "MAINTENANCE") return reply;
    } catch (err) {
      // a request that used up its whole time limit is not asked again: that would only add load
      if (!more || err instanceof ApiError || init.signal?.aborted) throw err;
    } finally {
      endTurn();
    }
    await pause(RETRY_PAUSES_MS[attempt]);
  }
}

// ── lists that hardly ever change ───────────────────────────
const STEADY = new RegExp("/(school/(grades|years|sections|subjects)|subscriptions/plans|system/languages)(\\?[^/]*)?$");
const STEADY_MS = 60_000;
const steady = new Map<string, { at: number; reply: Reply }>();

// ── sharing identical reads ─────────────────────────────────
const inFlight = new Map<string, Promise<Reply>>();

function shared(url: string, init: RequestInit, timeoutMs: number): Promise<Reply> {
  if (init.signal) return read(url, init, timeoutMs);
  // the signed-in person is part of the key, so one account never receives another's reply
  const key = `${new Headers(init.headers).get("authorization") ?? ""} ${url}`;
  const kept = STEADY.test(url) ? steady.get(key) : undefined;
  if (kept && Date.now() - kept.at < STEADY_MS) return Promise.resolve(kept.reply);
  const running = inFlight.get(key);
  if (running) return running;
  const request: Promise<Reply> = read(url, init, timeoutMs).then((reply) => {
    if (reply.status === 200 && STEADY.test(url)) steady.set(key, { at: Date.now(), reply });
    return reply;
  }).finally(() => {
    if (inFlight.get(key) === request) inFlight.delete(key);
  });
  inFlight.set(key, request);
  return request;
}

/** Calls the backend and returns the parsed reply, or throws an Error with a message that can be shown. */
export async function apiJson<T>(url: string, init: RequestInit = {}, options: ApiOptions = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const reading = method === "GET" || method === "HEAD";
  const timeoutMs = options.timeoutMs ?? (reading ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS);
  const saved = saving(method, url);
  let reply: Reply;
  try {
    if (reading) reply = await shared(url, init, timeoutMs);
    else {
      // a read that started before this change may show the old data: the screen reloading afterwards must ask again
      inFlight.clear();
      steady.clear();
      try {
        reply = await send(url, init, timeoutMs);
      } finally {
        inFlight.clear();
        steady.clear();
      }
    }
  } catch (err) {
    saved(false);
    if (err instanceof ApiError) {
      throw new ApiError(reading ? "The server is taking too long to answer. Please try again." : "The server is taking too long to answer. Check whether your change was saved before trying again.", err.status);
    }
    throw new ApiError(options.unreachable ?? "Cannot reach the ERP backend.", 0);
  }
  // parsed separately for each caller, so one screen changing its copy does not change another's
  const body = parse(reply.text);
  saved(reply.status >= 200 && reply.status < 300);
  if (reply.status < 200 || reply.status >= 300) {
    throw new ApiError((typeof body.error === "string" && body.error) || (options.failed?.(reply.status) ?? `Request failed (${reply.status}).`), reply.status);
  }
  return body as T;
}
