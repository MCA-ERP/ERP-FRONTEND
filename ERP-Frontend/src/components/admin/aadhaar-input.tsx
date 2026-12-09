"use client";
import { useEffect, useRef, useState } from "react";
import { inputCls } from "@/components/admin/ui";

/**
 * The full 12-digit Aadhaar is typed, then shown masked with only the last four digits. Only those four ever leave the
 * browser: `onLast4` gets them once all twelve are in.
 */
export function AadhaarInput({ last4, onLast4, required }: { last4: string; onLast4: (v: string) => void; required?: boolean }) {
  const [full, setFull] = useState("");
  const [typing, setTyping] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const short = full.length > 0 && full.length < 12;
  useEffect(() => { box.current?.setCustomValidity(short ? "Enter all 12 digits of the Aadhaar number." : ""); }, [short]);
  const shown = typing ? full.replace(/(\d{4})(?=\d)/g, "$1 ") : short ? full : full || last4 ? `XXXX XXXX ${full ? full.slice(-4) : last4}` : "";
  return (
    <input ref={box} className={inputCls} inputMode="numeric" autoComplete="off" maxLength={14} placeholder="12-digit Aadhaar number" required={required && !last4} value={shown}
      onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
      onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 12); setFull(d); onLast4(d.length === 12 ? d.slice(-4) : ""); }} />
  );
}
