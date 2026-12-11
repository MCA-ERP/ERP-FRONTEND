import type { DashboardSummary } from "@/lib/admin-api";

export interface UserBuckets {
  /** Platform team and everyone who runs a school: principals, registrars, accountants and so on. */
  admins: number;
  platform: number;
  schoolAdmins: number;
  /** Teaching staff: teachers, class teachers and heads of department. */
  teachers: number;
  /** Everyone else on a school's staff: accountants, librarians, front office and so on. */
  nonTeaching: number;
  /** Enrolled student records, which may not have a login. */
  students: number;
  parents: number;
  total: number;
}

const TEACHING = ["Faculty", "ClassTeacher", "HOD"];
const SCHOOL_ADMIN = ["InstitutionAdmin", "Principal", "VicePrincipal", "Chairman"];
/** Which group a role counts in. Students come from the student records, and applicants are not part of the school. */
function kindOf(role: string, institution: string | null): "teaching" | "non-teaching" | "parent" | "platform" | "school-admin" | "skip" {
  if (role === "Student" || role === "Applicant") return "skip";
  if (TEACHING.includes(role)) return "teaching";
  if (role === "Parent") return "parent";
  if (institution === null) return "platform";
  return SCHOOL_ADMIN.includes(role) ? "school-admin" : "non-teaching";
}

/** Splits the account counts into the four groups the Dashboard talks about. Pure, so it is easy to check. */
export function userBuckets(userCounts: DashboardSummary["userCounts"], schools: { students: number }[]): UserBuckets {
  let platform = 0, schoolAdmins = 0, teachers = 0, nonTeaching = 0, parents = 0;
  for (const r of userCounts) {
    const kind = kindOf(r.role, r.institution_id);
    if (kind === "teaching") teachers += r.n;
    else if (kind === "non-teaching") nonTeaching += r.n;
    else if (kind === "parent") parents += r.n;
    else if (kind === "platform") platform += r.n;
    else if (kind === "school-admin") schoolAdmins += r.n;
  }
  const students = schools.reduce((a, s) => a + s.students, 0);
  const admins = platform + schoolAdmins;
  return { admins, platform, schoolAdmins, teachers, nonTeaching, students, parents, total: admins + teachers + nonTeaching + students + parents };
}

/** Per school and per group, for the "Users by school" table. */
export function usersBySchool(userCounts: DashboardSummary["userCounts"], schools: DashboardSummary["schools"]) {
  const by = new Map<string, { admins: number; teachers: number; nonTeaching: number; parents: number }>();
  for (const r of userCounts) {
    if (!r.institution_id) continue;
    const kind = kindOf(r.role, r.institution_id);
    if (kind === "skip") continue;
    const row = by.get(r.institution_id) ?? { admins: 0, teachers: 0, nonTeaching: 0, parents: 0 };
    if (kind === "teaching") row.teachers += r.n;
    else if (kind === "non-teaching") row.nonTeaching += r.n;
    else if (kind === "parent") row.parents += r.n;
    else row.admins += r.n;
    by.set(r.institution_id, row);
  }
  return schools.map((s) => {
    const u = by.get(s.id) ?? { admins: 0, teachers: 0, nonTeaching: 0, parents: 0 };
    return { school: s, ...u, students: s.students, total: u.admins + u.teachers + u.nonTeaching + u.parents + s.students };
  });
}

/** "8–9 am" for hour 8, in 12-hour style. */
export function hourLabel(h: number | null): string {
  if (h === null) return "—";
  const f = (x: number) => `${x % 12 === 0 ? 12 : x % 12}`;
  const end = (h + 1) % 24;
  const sfx = (x: number) => (x < 12 ? "am" : "pm");
  return sfx(h) === sfx(end) ? `${f(h)}–${f(end)} ${sfx(h)}` : `${f(h)} ${sfx(h)}–${f(end)} ${sfx(end)}`;
}
