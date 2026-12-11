"use client";

import { adminFetch, json } from "@/lib/admin-api";
import { downloadCsv } from "@/components/admin/csv";
import { BulkUpload, inBatches, isoDate, type BulkField, type BulkLine, type BulkRow } from "@/components/admin/bulk-upload";
import { ErrorBanner, useLoad } from "@/components/admin/ui";

/** Students and staff added to one school by the platform team. */

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const STUDENT_FIELDS: BulkField[] = [
  { key: "name", label: "Name", required: true, format: "First and last name", example: "Riya Shah" },
  { key: "cls", label: "Class", required: true, format: "Must match a class name of the school", example: "Class 1" },
  { key: "section", label: "Section", required: true, format: "A section that exists in that class", example: "A" },
  { key: "dob", label: "Date of birth", required: true, date: true, format: "DD/MM/YYYY, or an Excel date", example: "12/04/2019" },
  { key: "father", label: "Father", required: true, format: "Father's name", example: "Kiran Shah" },
  { key: "mobile", label: "Mobile", required: true, format: "At least 10 digits", example: "9848012311" },
];

export function BulkStudentsForSchool({ schoolId }: { schoolId: string }) {
  const setup = useLoad(() => adminFetch<{ grades: { id: string; name: string }[]; sections: { grade_id: string; name: string }[]; has_year: boolean }>(`/schools/${schoolId}/class-setup`), [schoolId]);
  const grades = setup.data?.grades ?? [];
  const sections = setup.data?.sections ?? [];

  const check = (rows: BulkRow[]) => {
    const seen = new Set<string>();
    return rows.map((r) => {
      const bad: string[] = [];
      const grade = grades.find((g) => same(g.name, r.cls));
      const own = sections.filter((s) => s.grade_id === grade?.id);
      if (!r.name.includes(" ")) bad.push("name (first and last)");
      if (!grade) bad.push("class");
      if (grade && (own.length ? !own.some((s) => same(s.name, r.section)) : !!r.section)) bad.push("section");
      if (!isoDate(r.dob)) bad.push("date of birth");
      if (!r.father) bad.push("father's name");
      if (/e\+/i.test(r.mobile) || r.mobile.replace(/\D/g, "").length < 10) bad.push("mobile");
      if (bad.length) return `Check ${bad.join(", ")}`;
      const key = `${r.name}|${r.dob}|${r.mobile.replace(/\D/g, "").slice(-10)}`.toLowerCase();
      if (seen.has(key)) return "Duplicate: same name, date of birth and mobile as an earlier row";
      seen.add(key);
      return "";
    });
  };

  const upload = async (lines: BulkLine[], progress: (n: number) => void, stopped: () => boolean) => {
    let done = 0, tried = 0;
    const failed: { line: number; message: string }[] = [];
    // each section goes in order, in small batches; different sections run side by side
    const bySection = new Map<string, BulkLine[]>();
    for (const l of lines) { const k = `${l.values.cls}|${l.values.section}`.toLowerCase(); bySection.set(k, [...(bySection.get(k) ?? []), l]); }
    const queue = [...bySection.values()];
    await Promise.all(Array.from({ length: 3 }, async () => {
      for (let group = queue.shift(); group; group = queue.shift()) {
        for (let i = 0; i < group.length; i += 20) {
          if (stopped()) return;
          const batch = group.slice(i, i + 20);
          const rows = batch.map(({ values: v }) => {
            const [first, ...rest] = v.name.split(/\s+/);
            const grade = grades.find((g) => same(g.name, v.cls))!;
            const section = sections.find((s) => s.grade_id === grade.id && same(s.name, v.section))?.name ?? v.section;
            return { first_name: first, last_name: rest.join(" "), grade: grade.name, section, date_of_birth: isoDate(v.dob), guardian_name: v.father, guardian_phone: v.mobile, guardian_relation: "Father" };
          });
          try {
            const r = await adminFetch<{ added: number; rows: { row: number; ok: boolean; error?: string }[] }>(`/schools/${schoolId}/bulk-students`, json("POST", { rows }));
            done += r.added;
            for (const x of r.rows) if (!x.ok) failed.push({ line: batch[x.row].line, message: x.error ?? "Could not add this student." });
          } catch (e) {
            for (const l of batch) failed.push({ line: l.line, message: e instanceof Error ? e.message : "failed" });
          }
          tried += batch.length;
          progress(tried);
        }
      }
    }));
    return { done, failed: failed.sort((a, b) => a.line - b.line) };
  };

  return (
    <div className="space-y-4">
      <ErrorBanner message={setup.error} />
      {setup.data && !setup.data.has_year && <ErrorBanner message="This school has no current academic year yet, so students cannot be added." />}
      <BulkUpload key={schoolId} noun="students" templateName="student-upload-template" fields={STUDENT_FIELDS} ready={!!setup.data} check={check} upload={upload} openHref={`/super-admin/schools/${schoolId}`} openLabel="Open the school" />
    </div>
  );
}

const STAFF_FIELDS: BulkField[] = [
  { key: "name", label: "Name", required: true, format: "Full name", example: "Sunitha Rao" },
  { key: "emp_code", label: "Staff ID", required: false, format: "Must not be in use. Empty gets one automatically", example: "EMP-1210" },
  { key: "designation", label: "Designation", required: false, format: "For example PRT, TGT, Accountant", example: "TGT" },
  { key: "department", label: "Department", required: false, format: "A department of the school", example: "Science" },
  { key: "joined_on", label: "Joining date", required: false, date: true, format: "DD/MM/YYYY, or an Excel date", example: "01/12/2026" },
  { key: "mobile", label: "Mobile", required: false, format: "Phone number", example: "+91 97010 22114" },
  { key: "email", label: "Email", required: true, format: "Their login. Must not already have an account", example: "sunitha.rao@school.example" },
];
type StaffReply = { valid: number; invalid: number; rows: { row: number; name: string; ok: boolean; error?: string; email?: string; emp_code?: string; temporary_password?: string }[] };
const staffRows = (rows: BulkRow[]) => rows.map((x) => ({ name: x.name, emp_code: x.emp_code || undefined, designation: x.designation || undefined, department: x.department || undefined, joined_on: isoDate(x.joined_on ?? "") || undefined, mobile: x.mobile || undefined, email: x.email }));

export function BulkStaffForSchool({ schoolId }: { schoolId: string }) {
  const send = (dry: boolean, rows: BulkRow[]) => adminFetch<StaffReply>(`/schools/${schoolId}/bulk-staff`, json("POST", { dry, rows: staffRows(rows) }));
  // a trial run on the server finds used emails and staff IDs before anything is saved
  const check = async (rows: BulkRow[]) => {
    const replies = await inBatches(rows, 200, (part) => send(true, part));
    const seen = new Set<string>();
    return rows.map((x, i) => {
      const r = replies[Math.floor(i / 200)];
      if (x.joined_on && !isoDate(x.joined_on)) return "Check joining date";
      const bad = r.rows.find((y) => y.row === (i % 200) + 2 && !y.ok)?.error;
      if (bad) return bad;
      const keys = [`e:${x.email.toLowerCase()}`, x.mobile.replace(/\D/g, "").length >= 10 ? `m:${x.mobile.replace(/\D/g, "").slice(-10)}` : "", x.emp_code ? `c:${x.emp_code.toLowerCase()}` : ""].filter(Boolean);
      const hit = keys.find((k) => seen.has(k));
      if (hit) return `Duplicate: ${hit.startsWith("e:") ? "email" : hit.startsWith("m:") ? "mobile" : "staff ID"} is the same as an earlier row`;
      keys.forEach((k) => seen.add(k));
      return "";
    });
  };
  const upload = async (lines: BulkLine[], progress: (n: number) => void, stopped: () => boolean) => {
    let done = 0;
    const failed: { line: number; message: string }[] = [];
    const made: StaffReply["rows"] = [];
    await inBatches(lines, 200, async (part, from) => {
      if (stopped()) return;
      const r = await send(false, part.map((l) => l.values));
      done += r.valid; made.push(...r.rows.filter((y) => y.ok));
      failed.push(...r.rows.filter((y) => !y.ok).map((y) => ({ line: part[y.row - 2]?.line ?? y.row, message: y.error ?? "Invalid row." })));
      progress(from + part.length);
    });
    return {
      done,
      failed,
      extra: made.length ? (
        <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-slate-800">
          Download the sign-in details now. The temporary passwords are not shown again.
          <button type="button" className="ml-2 font-semibold text-[#026f9b] underline" onClick={() => downloadCsv("staff-logins", ["Name", "Email", "Staff ID", "Temporary password"], made.map((m) => [m.name, m.email ?? "", m.emp_code ?? "", m.temporary_password ?? ""]))}>Download sign-in details</button>
        </p>
      ) : null,
    };
  };
  return <BulkUpload key={schoolId} noun="staff" templateName="staff-upload-template" fields={STAFF_FIELDS} check={check} upload={upload} openHref={`/super-admin/schools/${schoolId}`} openLabel="Open the school" />;
}
