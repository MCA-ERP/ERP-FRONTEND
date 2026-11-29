"use client";

import { useSearchParams } from "next/navigation";
import { Chip } from "@/components/admin/dash-ui";
import { StepStrip } from "./strip";

/** Small pieces shared by the Library portal's pages. */
export { Table, Tile, Tiles, pill, solid, name, post, input, Field, Avatar, Done, initials, primary } from "../../gate/p/ui";
export { StepStrip };

const TONE: Record<string, "good" | "warn" | "bad" | "info" | "mute"> = {
  Available: "good", Issued: "warn", Overdue: "bad", Returned: "good", Lost: "bad", Damaged: "bad", "Reference only": "info", Inactive: "mute",
  Active: "good", Blocked: "bad", Unpaid: "warn", Paid: "good", Waived: "mute", "Ready to collect": "good", Waiting: "warn", Cancelled: "mute",
  Cleared: "good", Pending: "warn", Delivered: "good", "Not delivered": "bad", "Partly delivered": "warn", "Due soon": "warn", "On loan": "info", "On time": "good", Late: "bad", Good: "good",
};
export const Status = ({ s }: { s: string }) => <Chip tone={TONE[s] ?? "mute"}>{s}</Chip>;

export const day = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export const num = (n: number) => n.toLocaleString("en-IN");
export const todayIst = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
/** What a search hit asked to find on the page it opened (?q=). */
export const useFind = () => useSearchParams().get("q") ?? "";
export const note = "rounded-xl border border-[#c0e4f3] bg-[#f3f9fd] px-3.5 py-2.5 text-[12.5px] text-slate-800";
export const card = "rounded-2xl border border-slate-200 bg-white";
