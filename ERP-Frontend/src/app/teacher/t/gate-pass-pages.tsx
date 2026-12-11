"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, SimpleTable, useAction } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ExportPrint } from "@/components/admin/export-print";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { Head } from "./head";
import { Empty, Loading, day } from "./dash-pages";
import { blueBtn, smallBtn } from "./ui";

interface Pass { id: string; code: string; name: string; class_dept: string; reason: string; details: string; picked_up_by: string; collector_mobile: string; pickup_via: string; otp_to: string; requested_at: string | null; out_at: string | null; pass_date: string; status: string }
const tone = (s: string) => (s === "Left" || s === "Expected" ? "good" : s === "Pending approval" ? "warn" : s === "Rejected" ? "bad" : "mute") as "good" | "warn" | "bad" | "mute";
const check = (p: Pass) => (p.pickup_via === "OTP" ? `Code from ${p.otp_to.toLowerCase() || "parent"}` : p.pickup_via === "Authorised" ? "On the pickup list" : "—");

/** Early-leave passes the gate raised for my class: I approve or reject them; the gate then lets the student go. */
export function ClassGatePasses() {
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ is_class_teacher: boolean; items: Pass[]; waiting: number }>("/teacher/gate-passes"), []);
  const act = useAction(reload);
  const [busyId, setBusyId] = useState("");
  const decide = (id: string, action: "approve" | "reject") => { setBusyId(id); void act.run(() => schoolFetch(`/teacher/gate-passes/${id}/decide`, json("POST", { action }))).finally(() => setBusyId("")); };
  const items = data?.items ?? [];
  return (
    <div data-report>
      <Head title="Gate Passes" subtitle="Early-leave passes for your class from the school gate. A student leaves only after you approve." />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !data} />
      {data && !data.is_class_teacher && <Panel title="Gate passes"><Empty text="Gate passes go to the class teacher. You are not a class teacher this year." /></Panel>}
      {data && data.is_class_teacher && (
        <Panel title="Gate passes" sub={`${data.waiting} waiting`} right={<ExportPrint name="class-gate-passes" head={["Pass", "Student name", "Reason", "Picked up by", "Date", "Status"]} rows={items.map((p) => [p.code, p.name, p.details || p.reason, p.picked_up_by, day(p.pass_date), p.status])} />}>
          <SimpleTable head={["Pass", "Student name", "Reason", "Picked up by", "Check", "Date", "Status", ""].map((h) => ({ h }))} empty="No gate passes for your class in the last 60 days."
            rows={items.map((p) => [p.code, <b key="s" className="font-semibold text-slate-900">{p.name}</b>, p.details || p.reason, <span key="c">{p.picked_up_by || "—"}{p.collector_mobile && <span className="block text-[11.5px] text-slate-500">{p.collector_mobile}</span>}</span>, check(p), `${day(p.pass_date)}${p.requested_at ? ` ${p.requested_at}` : ""}`, <Chip key="st" tone={tone(p.status)}>{p.status}</Chip>,
              p.status === "Pending approval" ? <span key="a" className="flex justify-end gap-1.5"><button type="button" className={smallBtn} disabled={act.busy && busyId === p.id} onClick={() => decide(p.id, "reject")}>Reject</button><button type="button" className={blueBtn} disabled={act.busy && busyId === p.id} onClick={() => decide(p.id, "approve")}>Approve</button></span> : null])} />
        </Panel>
      )}
    </div>
  );
}
