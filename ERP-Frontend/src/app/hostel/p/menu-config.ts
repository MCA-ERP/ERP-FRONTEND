import { MENU as SCHOOL_MENU } from "../../school/s/menu-config";

/**
 * The Hostel portal menu: each module is a sidebar item, its sections are the links under it and the pages inside a
 * section are its tabs. Hostels, rooms, beds, allocations, the mess and complaints are the records of the School Admin's
 * Hostel module; the help desk, calendar, leave, payslip and claim screens are the ones every staff portal shares.
 */
export interface MenuPage { key: string; title: string; /** the screen draws its own title */ own?: boolean; /** title and subtitle drawn above a shared screen */ text?: [string, string] }
export interface MenuSection { key: string; label: string; pages: MenuPage[]; school?: [string, string]; /** reached from links and search, not listed in the sidebar */ hidden?: boolean }
export interface MenuModule { label: string; group: string; sections: MenuSection[] }

/** A whole section of a School Admin module, with its own tabs. */
const from = (module: string, section: string, label?: string): MenuSection => {
  const s = SCHOOL_MENU[module]?.sections.find((x) => x.key === section);
  if (!s) throw new Error(`${module} has no section ${section}`);
  return { key: section, label: label ?? s.label, school: [module, section], pages: s.pages.map((p) => ({ key: p.key, title: p.title })) };
};
/** A section of this portal's pages: each draws its own title. */
const mine = (key: string, label: string, tabs: [string, string][]): MenuSection => ({ key, label, pages: tabs.map(([k, title]) => ({ key: k, title, own: true })) });
/** A sidebar item with one section. */
const single = (label: string, group: string, key: string, tabs: [string, string][]): MenuModule => ({ label, group, sections: [mine(key, label, tabs)] });

export const MENU: Record<string, MenuModule> = {
  dashboard: { label: "Dashboard", group: "Overview", sections: [
    mine("hostel-dashboard", "Hostel Dashboard", [["overview", "Overview"], ["notifications", "Alerts & Notifications"], ["settings", "Settings"], ["sent-messages", "Sent Messages"]]),
    { key: "my-claims", label: "My Claims", pages: [{ key: "submit-a-claim", title: "Submit a Claim" }, { key: "my-claims", title: "My Claims" }] },
    { key: "school-calendar", label: "School Calendar", pages: [{ key: "month-view", title: "Month View" }, { key: "coming-up", title: "Coming Up" }] },
  ] },
  mywork: { label: "My Work", group: "Overview", sections: [from("mywork", "my-leave", "My Leave"), { key: "my-payslips", label: "My Payslips", pages: [{ key: "payslips", title: "Payslips" }] }] },
  hostels: single("Hostels", "Hostels", "hostels", [["hostels", "Hostels"], ["floor-plan", "Floor Plan"], ["add-rooms", "Add Rooms"]]),
  rooms: single("Rooms & Beds", "Hostels", "rooms-beds", [["rooms", "Rooms"], ["beds", "Beds"]]),
  allocation: single("Student Allocation", "Residents", "student-allocation", [["applications", "Applications"], ["residents", "Residents"], ["changes", "Room Changes & Vacating"], ["parent-app", "Parent App Applications"]]),
  mess: { label: "Mess", group: "Residents", sections: [
    mine("mess", "Mess", [["weekly-menu", "Weekly Menu"], ["meal-count", "Meal Count"], ["meal-plans", "Meal Plans"], ["feedback", "Feedback"]]),
    mine("canteen-counter", "Canteen Counter", [["sell", "Sell"], ["wallet", "Wallet Purchases"]]),
  ] },
  complaints: single("Complaints", "Residents", "complaints", [["complaints", "Complaints"]]),
  reports: { label: "Reports", group: "Insights", sections: [mine("hostel-reports", "Hostel Reports", [["reports", "Reports & Downloads"]])] },
  help: { label: "Help & Support", group: "Insights", sections: [
    { key: "help-centre", label: "Help Centre", pages: [{ key: "help-centre", title: "Help Centre" }] },
    { key: "help-desk", label: "Help Desk", pages: [{ key: "raise-a-request", title: "Raise a Request" }, { key: "my-requests", title: "My Requests" }] },
  ] },
};

/** What a sidebar item, section or page needs in the school's plan (any one). Keys: module, module/section or module/section/page. */
export const NEEDS: Record<string, string[]> = {
  ...Object.fromEntries(["dashboard/hostel-dashboard", "mess"].map((k) => [k, ["hostel", "cafeteria"]])),
  ...Object.fromEntries(["hostels", "rooms", "allocation", "complaints", "reports"].map((k) => [k, ["hostel"]])),
  "dashboard/my-claims": ["employee_self_service"], "mywork/my-payslips": ["employee_self_service"],
};
/** Whether the school's plan has what this key and everything above it needs. */
export const inPlan = (key: string, has: (m: string) => boolean) => key.split("/").every((_, i, parts) => { const need = NEEDS[parts.slice(0, i + 1).join("/")]; return !need || need.some(has); });

export const sectionHref = (module: string, section: string) => `/hostel/${module}/${section}`;
/** A module's first page, or one of its tabs (in whichever section has it). */
export const goTo = (module: string, tab?: string) => `${sectionHref(module, (MENU[module].sections.find((s) => s.pages.some((p) => p.key === tab)) ?? MENU[module].sections[0]).key)}${tab ? `?tab=${tab}` : ""}`;

/** The 6 steps of the hostel, and the page each one is done on. */
export const STEPS: { key: string; label: string; href: string }[] = [
  { key: "hostels", label: "Hostels", href: goTo("hostels") },
  { key: "rooms", label: "Rooms", href: goTo("rooms", "rooms") },
  { key: "beds", label: "Beds", href: goTo("rooms", "beds") },
  { key: "allocate", label: "Allocate students", href: goTo("allocation") },
  { key: "mess", label: "Mess", href: goTo("mess") },
  { key: "complaints", label: "Complaints", href: goTo("complaints") },
];
