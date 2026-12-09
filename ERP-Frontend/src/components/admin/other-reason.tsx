"use client";
import { inputCls } from "@/components/admin/ui";

/** Picking "Other" in a list always asks why: a required box that appears under it. */
export const OTHER = "Other";
export const isOther = (choice: string | null | undefined) => choice === OTHER;
/** What gets saved: the choice, or "Other: <reason>" when Other was chosen. */
export const withReason = (choice: string, reason: string) => (isOther(choice) ? `${OTHER}: ${reason.trim()}` : choice);

export function OtherReason({ show, value, onChange, label = "Reason", max = 100 }: { show: boolean; value: string; onChange: (v: string) => void; label?: string; max?: number }) {
  if (!show) return null;
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[12.5px] font-medium text-slate-900">{label} *</span>
      <input className={inputCls} required minLength={2} maxLength={max} placeholder="Please say what it is" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
