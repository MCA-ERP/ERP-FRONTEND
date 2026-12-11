"use client";

import { adminFetch, json, type Plan } from "@/lib/admin-api";
import { downloadCsv } from "@/components/admin/csv";
import { BulkUpload, type BulkField, type BulkLine, type BulkRow } from "@/components/admin/bulk-upload";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { BOARDS, CLASSES, DOC_AFF, DOC_REG, MEDIUMS, STATES, TYPES, needsBoardDocs } from "./add-school";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const tempPassword = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("") + "7#"; // ends with a number and a symbol, which the password rules may require
};
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const oneOf = (list: string[], v: string) => list.find((x) => same(x, v));
const DOCS = [...DOC_REG.map((t) => ({ t, cat: "registration" as const })), ...DOC_AFF.map((t) => ({ t, cat: "affiliation" as const }))];
const docKey = (t: string) => `doc:${t}`;

const fieldsFor = (plans: Plan[]): BulkField[] => [
  { key: "name", label: "School name", required: true, format: "Full name of the school", example: "Green Valley High School" },
  { key: "branch", label: "Branch", required: true, format: "The branch; the main branch if there is only one", example: "Kukatpally" },
  { key: "board", label: "Board", required: true, format: BOARDS.join(", "), example: "CBSE" },
  { key: "type", label: "School type", required: true, format: TYPES.join(", "), example: TYPES[0] },
  { key: "medium", label: "Medium", required: true, format: MEDIUMS.join(", "), example: "English" },
  { key: "classes", label: "Classes offered", required: true, format: CLASSES.join(", "), example: CLASSES[2] },
  { key: "students", label: "Students", required: true, format: "Number of students, 1 or more", example: "800" },
  { key: "udise", label: "UDISE code", required: true, format: "11 digits", example: "36010101234" },
  { key: "affiliation", label: "Affiliation number", required: false, format: "Required, except for Play school and Montessori", example: "3630123" },
  { key: "established", label: "Year established", required: true, format: "Four digits", example: "2008" },
  { key: "city", label: "City", required: true, format: "City or town", example: "Hyderabad" },
  { key: "state", label: "State", required: true, format: "State name", example: "Telangana" },
  { key: "email", label: "School email", required: true, format: "An email address", example: "office@greenvalley.example" },
  { key: "phone", label: "School phone", required: true, format: "At least 10 digits", example: "9848012311" },
  { key: "campus", label: "Campus name", required: true, format: "Name of the main campus", example: "Main campus" },
  { key: "head", label: "Campus head", required: true, format: "Principal or campus in-charge", example: "Mrs. Anita Rao" },
  { key: "address", label: "Campus address", required: true, format: "Building, street, area", example: "Plot 12, KPHB Colony" },
  { key: "pin", label: "PIN code", required: true, format: "6 digits", example: "500072" },
  { key: "plan", label: "Plan", required: true, format: plans.map((p) => p.name).join(", ") || "A plan name", example: plans[0]?.name ?? "Starter" },
  { key: "start", label: "Start", required: true, format: "Trial or Paid", example: "Trial" },
  { key: "admin", label: "Admin name", required: true, format: "First and last name", example: "Ravi Kumar" },
  { key: "adminEmail", label: "Admin email", required: true, format: "Their sign-in. Not used by another account", example: "ravi@greenvalley.example" },
  { key: "adminPhone", label: "Admin phone", required: true, format: "At least 10 digits", example: "9848012312" },
  ...DOCS.map(({ t, cat }): BulkField => ({ key: docKey(t), label: t, required: cat === "registration", format: cat === "registration" ? "Certificate number" : "Certificate number. Required, except for Play school and Montessori", example: "REG/2008/1042" })),
];

/** Registers many schools from one Excel or CSV file: the school, its main campus, its documents and its admin login. */
export function BulkSchools() {
  const plans = useLoad(() => adminFetch<{ plans: Plan[] }>("/plans"), []);
  const list = plans.data?.plans ?? [];
  const planFor = (name: string) => list.find((p) => same(p.code, name) || same(p.name, name));

  const check = (rows: BulkRow[]) => {
    const seen = new Set<string>();
    const same_ = new Set<string>();
    return rows.map((v) => {
      const bad: string[] = [];
      const board = oneOf(BOARDS, v.board);
      const conditional = !board || needsBoardDocs(board);
      if (v.name.length < 2) bad.push("school name");
      if (!v.branch) bad.push("branch");
      if (!board) bad.push("board");
      if (!oneOf(TYPES, v.type)) bad.push("school type");
      if (!oneOf(MEDIUMS, v.medium)) bad.push("medium");
      if (!oneOf(CLASSES, v.classes)) bad.push("classes offered");
      if (!(Number(v.students) >= 1)) bad.push("students");
      if (!/^\d{11}$/.test(v.udise)) bad.push("UDISE code");
      if (conditional && !v.affiliation) bad.push("affiliation number");
      if (!(Number(v.established) >= 1800 && Number(v.established) <= new Date().getFullYear())) bad.push("year established");
      if (!v.city) bad.push("city");
      if (!oneOf(STATES, v.state)) bad.push("state");
      if (!EMAIL.test(v.email)) bad.push("school email");
      if (v.phone.replace(/\D/g, "").length < 10) bad.push("school phone");
      if (!v.campus) bad.push("campus name");
      if (!v.head) bad.push("campus head");
      if (!v.address) bad.push("campus address");
      if (!/^\d{6}$/.test(v.pin)) bad.push("PIN code");
      if (!planFor(v.plan)) bad.push("plan");
      if (!/^(trial|paid)$/i.test(v.start)) bad.push("start (Trial or Paid)");
      if (v.admin.length < 2) bad.push("admin name");
      if (!EMAIL.test(v.adminEmail)) bad.push("admin email");
      if (v.adminPhone.replace(/\D/g, "").length < 10) bad.push("admin phone");
      for (const { t, cat } of DOCS) if ((cat === "registration" || conditional) && !v[docKey(t)]) bad.push(t.toLowerCase());
      if (bad.length) return `Check ${bad.join(", ")}`;
      const email = v.adminEmail.toLowerCase();
      if (seen.has(email)) return "Duplicate: admin email is the same as an earlier row";
      const udise = `u:${v.udise}`;
      const named = `n:${v.name}|${v.branch}`.toLowerCase();
      if (same_.has(udise)) return "Duplicate: UDISE code is the same as an earlier row";
      if (same_.has(named)) return "Duplicate: school name and branch are the same as an earlier row";
      seen.add(email); same_.add(udise); same_.add(named);
      return "";
    });
  };

  const upload = async (lines: BulkLine[], progress: (n: number) => void, stopped: () => boolean) => {
    const failed: { line: number; message: string }[] = [];
    const made: { school: string; email: string; password: string }[] = [];
    let n = 0;
    for (const { line, values: v } of lines) {
      if (stopped()) break;
      const password = tempPassword();
      const [first, ...rest] = v.admin.split(/\s+/);
      let id = "";
      try {
        const created = await adminFetch<{ school: { id: string } }>("/schools", json("POST", {
          name: v.name, branch: v.branch, board: oneOf(BOARDS, v.board), type: oneOf(TYPES, v.type), medium_of_instruction: oneOf(MEDIUMS, v.medium), classes_offered: oneOf(CLASSES, v.classes),
          city: v.city, state: oneOf(STATES, v.state), contact_email: v.email, contact_phone: v.phone, student_estimate: Number(v.students), udise_code: v.udise,
          affiliation_number: v.affiliation || null, established_year: Number(v.established),
          plan_code: planFor(v.plan)!.code, status: /^paid$/i.test(v.start) ? "Active" : "Trial",
          admin: { first_name: first, last_name: rest.join(" ") || "Admin", email: v.adminEmail, phone: v.adminPhone, password },
        }));
        id = created.school.id;
        made.push({ school: v.name, email: v.adminEmail, password });
        await adminFetch(`/schools/${id}/campuses`, json("POST", { code: "MAIN", name: v.campus, address: v.address, city: v.city, state: oneOf(STATES, v.state), postal_code: v.pin, principal_name: v.head, is_main: true }));
        for (const { t, cat } of DOCS) {
          if (!v[docKey(t)]) continue;
          await adminFetch(`/schools/${id}/documents`, json("POST", { category: cat, doc_type: t, number: v[docKey(t)], file_url: null }));
        }
      } catch (e) {
        const why = e instanceof Error ? e.message : "Could not register";
        failed.push({ line, message: id ? `The school was registered, but a later step failed: ${why}. Open it to finish setting it up.` : why });
      }
      progress(++n);
    }
    return {
      done: made.length,
      failed,
      extra: made.length ? (
        <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-slate-800">
          Download the sign-in details now. The temporary passwords are not shown again.
          <button type="button" className="ml-2 font-semibold text-[#026f9b] underline" onClick={() => downloadCsv("school-admin-logins", ["School", "Admin email", "Temporary password"], made.map((m) => [m.school, m.email, m.password]))}>Download sign-in details</button>
        </p>
      ) : null,
    };
  };

  return (
    <div className="space-y-4">
      <ErrorBanner message={plans.error} />
      <BulkUpload noun="schools" templateName="school-upload-template" fields={fieldsFor(list)} ready={!!plans.data} check={check} upload={upload} openHref="/super-admin/schools/directory" openLabel="Open school directory" />
    </div>
  );
}
