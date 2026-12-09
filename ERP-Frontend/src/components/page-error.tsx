"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/monitor";

/** Shown in place of a screen that crashed, so the menu and the rest of the portal keep working. */
export function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    reportError(error);
  }, [error]);
  return (
    <div role="alert" className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="max-w-sm text-center">
        <h2 className="text-lg font-semibold text-slate-900">This page could not be shown</h2>
        <p className="mt-1 text-sm text-slate-500">Nothing else is affected. Try again, or choose another page from the menu.</p>
        <button type="button" onClick={() => retry()} className="mt-4 rounded-xl bg-mca-blue px-4 py-2 text-sm font-semibold text-white hover:bg-mca-blue-shade">Try again</button>
      </div>
    </div>
  );
}
