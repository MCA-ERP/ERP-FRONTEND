"use client";

import { useEffect, useState } from "react";

/** How long a "saved" message stays on screen. */
const SHOWN_MS = 5000;

/** The green message after something is saved or deleted; it goes away on its own. Errors stay until dealt with. */
function Note({ text, className }: { text: string; className: string }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGone(true), SHOWN_MS);
    return () => clearTimeout(t);
  }, []);
  return gone ? null : <p role="status" className={`mb-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 ${className}`}>{text}</p>;
}
// a new message is a new box, with its own few seconds
export const SuccessNote = ({ text, className = "px-3 py-2 text-sm" }: { text: string; className?: string }) => (text ? <Note key={text} text={text} className={className} /> : null);
