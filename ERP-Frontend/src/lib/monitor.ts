/**
 * Error alerts (Sentry), switched on only when NEXT_PUBLIC_SENTRY_DSN is set. What leaves the browser is the error and
 * where in the code it happened: no signed-in person, page data, form values, clicks or log lines, the address without
 * what follows "?", and anything that looks like an email address, a number or a quoted value blanked out.
 */
const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
let loading: Promise<typeof import("@sentry/browser")> | null = null;

const blank = (text: string) => text
  .replace(/[^\s@"'(]+@[^\s@"')]+\.[A-Za-z]{2,}/g, "[email]")
  .replace(/"[^"]{0,200}"|'[^']{0,200}'/g, "[value]")
  .replace(/\d[\d -]{4,}\d/g, "[number]");

export function startMonitoring() {
  if (!DSN || typeof window === "undefined") return null;
  loading ??= import("@sentry/browser").then((Sentry) => {
    Sentry.init({
      dsn: DSN, sendDefaultPii: false, tracesSampleRate: 0, maxBreadcrumbs: 0,
      beforeSend(event) {
        delete event.user;
        delete event.extra;
        delete event.breadcrumbs;
        event.request = { url: window.location.origin + window.location.pathname };
        if (event.message) event.message = blank(event.message);
        for (const v of event.exception?.values ?? []) if (v.value) v.value = blank(v.value);
        return event;
      },
    });
    return Sentry;
  });
  return loading;
}

export function reportError(error: unknown) {
  void startMonitoring()?.then((Sentry) => Sentry.captureException(error)).catch(() => undefined);
}
