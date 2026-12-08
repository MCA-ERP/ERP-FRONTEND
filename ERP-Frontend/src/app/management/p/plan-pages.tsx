"use client";

import { Page, Status, Table, cell, num } from "./ui";

interface PlanRow { id: string; school: string; plan: string; status: string; students: number; student_limit: number | null; price_per_student_paise: number | null; trial_ends_on: string | null; renews_on: string | null }
const day = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const rupees = (paise: number | null) => (paise === null ? "—" : `₹${(paise / 100).toLocaleString("en-IN")}`);

export function PlanDetailsPage() {
  return (
    <Page<{ price: boolean; items: PlanRow[] }> path="/management/plans">
      {(d) => (
        <Table title="Plan details" noun="institutions" name="plan-details" empty="No institutions to show."
          head={["Institution", "Plan", "Status", "Students", "Student limit", ...(d.price ? ["Price per student a year"] : []), "Trial ends", "Renews on"]}
          rows={d.items.map((r) => [
            cell(r.school), cell(r.plan || "—"), cell(r.status, <Status status={r.status} />), cell(r.students, num(r.students)), cell(r.student_limit, r.student_limit === null ? "Unlimited" : num(r.student_limit)),
            ...(d.price ? [cell(r.price_per_student_paise, rupees(r.price_per_student_paise))] : []),
            cell(r.trial_ends_on, day(r.trial_ends_on)), cell(r.renews_on, day(r.renews_on)),
          ])} />
      )}
    </Page>
  );
}
