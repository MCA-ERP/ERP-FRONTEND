"use client";

import "./globals.css";
import { PageError } from "@/components/page-error";

/** Last resort: the app's own frame failed, so this brings its own page. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="bg-[#f3f5f7]">
        <PageError error={error} retry={retry} />
      </body>
    </html>
  );
}
