import { MENU as SCHOOL_MENU } from "../../school/s/menu-config";

/**
 * The Inventory & Assets portal menu: each module is a sidebar item, its sections are the links under it and the pages
 * inside a section are its tabs. Items, suppliers, orders, receipts, assets and maintenance are the records of the School
 * Admin's Inventory module; the help desk, calendar, leave, payslip and claim screens are the ones every staff portal
 * shares.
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
/** A sidebar item with one section of the same name. */
const single = (label: string, group: string, key: string, tabs: [string, string][]): MenuModule => ({ label, group, sections: [mine(key, label, tabs)] });

export const MENU: Record<string, MenuModule> = {
  dashboard: { label: "Dashboard", group: "Overview", sections: [
    mine("store-dashboard", "Store Dashboard", [["overview", "Overview"], ["notifications", "Alerts & Notifications"], ["settings", "Settings"], ["staff-exit-clearance", "Staff Exit Clearance"]]),
    { key: "my-claims", label: "My Claims", pages: [{ key: "submit-a-claim", title: "Submit a Claim" }, { key: "my-claims", title: "My Claims" }] },
    { key: "school-calendar", label: "School Calendar", pages: [{ key: "month-view", title: "Month View" }, { key: "coming-up", title: "Coming Up" }] },
  ] },
  mywork: { label: "My Work", group: "Overview", sections: [from("mywork", "my-leave", "My Leave"), { key: "my-payslips", label: "My Payslips", pages: [{ key: "payslips", title: "Payslips" }] }] },
  stock: single("Stock", "Store", "stock", [["items", "Items & Stock"], ["issue", "Issue Items"], ["movements", "Movements"], ["add", "Add Item"]]),
  "school-store": single("School Store", "Store", "school-store", [["uniforms", "Uniforms"], ["kits", "Book and Stationery Kits"], ["counter", "Counter Sale"], ["sales", "Sales and Returns"], ["orders", "Parent Orders"]]),
  suppliers: { label: "Suppliers", group: "Store", sections: [
    mine("suppliers", "Suppliers", [["suppliers", "Suppliers"], ["add", "Add Supplier"]]),
    mine("vendor-management", "Vendor Management", [["onboarding", "Onboarding and Checks"], ["scorecards", "Scorecards"]]),
  ] },
  purchases: { label: "Purchases", group: "Store", sections: [
    mine("purchases", "Purchases", [["requests", "Purchase Requests"], ["orders", "Purchase Orders"]]),
    mine("quotations", "Quotations", [["rfqs", "Requests for Quotation"], ["compare", "Comparison Sheet"]]),
    mine("invoice-matching", "Invoice Matching", [["match", "Three-way Match"]]),
  ] },
  "goods-receipt": single("Goods Receipt", "Store", "goods-receipt", [["waiting", "Waiting for Delivery"], ["record", "Record Receipt"], ["receipts", "Goods Receipts"]]),
  assets: single("Assets", "Assets", "assets", [["register", "Asset Register"], ["add", "Add Asset"]]),
  allocation: single("Asset Allocation", "Assets", "asset-allocation", [["locations", "Locations"], ["staff", "With Staff"], ["history", "Movement History"]]),
  maintenance: single("Maintenance", "Assets", "maintenance", [["schedule", "Schedule"], ["repairs", "Repair Requests"], ["contracts", "Contracts"]]),
  reports: { label: "Reports", group: "Insights", sections: [mine("store-reports", "Store Reports", [["stock", "Stock"], ["depreciation", "Asset Depreciation"]])] },
  help: { label: "Help & Support", group: "Insights", sections: [
    { key: "help-centre", label: "Help Centre", pages: [{ key: "help-centre", title: "Help Centre" }] },
    { key: "help-desk", label: "Help Desk", pages: [{ key: "raise-a-request", title: "Raise a Request" }, { key: "my-requests", title: "My Requests" }] },
  ] },
};

/** What a sidebar item, section or page needs in the school's plan (any one). Keys: module, module/section or module/section/page. */
export const NEEDS: Record<string, string[]> = {
  ...Object.fromEntries(["dashboard/store-dashboard", "stock", "school-store", "suppliers", "purchases", "goods-receipt", "assets", "allocation", "maintenance", "reports"].map((k) => [k, ["inventory"]])),
  "dashboard/store-dashboard/staff-exit-clearance": ["hr_payroll"],
  "dashboard/my-claims": ["employee_self_service"], "mywork/my-payslips": ["employee_self_service"],
};
/** Whether the school's plan has what this key and everything above it needs. */
export const inPlan = (key: string, has: (m: string) => boolean) => key.split("/").every((_, i, parts) => { const need = NEEDS[parts.slice(0, i + 1).join("/")]; return !need || need.some(has); });

export const sectionHref = (module: string, section: string) => `/inventory/${module}/${section}`;
/** A module's first page, or one of its tabs (in whichever section has it). */
export const goTo = (module: string, tab?: string) => `${sectionHref(module, (MENU[module].sections.find((s) => s.pages.some((p) => p.key === tab)) ?? MENU[module].sections[0]).key)}${tab ? `?tab=${tab}` : ""}`;

/** The 7 steps of the store and its assets, and the page each one is done on. */
export const STEPS: { key: string; label: string; href: string }[] = [
  ["stock", "Stock"], ["suppliers", "Suppliers"], ["purchases", "Purchase orders"], ["goods-receipt", "Goods receipt"], ["assets", "Asset register"], ["allocation", "Allocation"], ["maintenance", "Maintenance"],
].map(([key, label]) => ({ key: key!, label: label!, href: goTo(key!, key === "purchases" ? "orders" : undefined) }));
