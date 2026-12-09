/**
 * The Management portal menu: each module is a sidebar item, its sections are the links under it and the pages inside a
 * section are its tabs. Every page reads totals across the schools of the signed-in person's education group.
 */
export interface MenuPage { key: string; title: string; /** the page heading where it differs from the tab */ heading?: string; subtitle: string }
export interface MenuSection { key: string; label: string; pages: MenuPage[] }
export interface MenuModule { label: string; group: string; sections: MenuSection[] }

const p = (key: string, title: string, subtitle: string, heading?: string): MenuPage => ({ key, title, subtitle, heading });

/** The menu as this login's role sees it. */
export const menuFor = (pages: readonly string[]): [string, MenuModule][] => Object.entries(MENU)
  .map(([k, m]): [string, MenuModule] => [k, { ...m, sections: m.sections.filter((s) => k === "help" || pages.includes(`${k}/${s.key}`)) }]).filter(([, m]) => m.sections.length > 0);

export const MENU: Record<string, MenuModule> = {
  dashboard: { label: "Dashboard", group: "Overview", sections: [
    { key: "group-dashboard", label: "Group Dashboard", pages: [
      p("overview", "Overview", "Every branch at a glance: students, attendance, money and what needs a decision."),
      p("branch-comparison", "Branch Comparison", "The branches side by side on the measures the committee reviews every month."),
      p("notifications", "Alerts & Notifications", "Alerts raised by the branch portals that need the committee's eye."),
    ] },
    // the calendar screens draw their own headings
    { key: "school-calendar", label: "School Calendar", pages: [p("month-view", "Month View", ""), p("coming-up", "Coming Up", "")] },
  ] },
  "education-group": { label: "Education Group", group: "Overview", sections: [
    { key: "group-overview", label: "Group Overview", pages: [
      p("group-dashboard", "Group Dashboard", ""),
      p("institutions", "Institutions", "Every institution in the group, its board or university, legal entity and head."),
      p("campus-map", "Campus Map", "Where each campus is. Tap a pin to open that institution."),
      p("plan-details", "Plan Details", "The plan each institution is on, with its student limit and trial or renewal date. Plans are changed by the platform team."),
    ] },
    { key: "drill-down", label: "Drill-down", pages: [
      p("explore", "Explore", "Pick an institution to drill into. Then pick a campus, then a class."),
      p("compare-institutions", "Compare Institutions", "Institutions side by side on the same measures. Schools and colleges can be compared separately."),
    ] },
    { key: "colleges", label: "Colleges", pages: [
      p("programmes", "Programmes", "Every programme the colleges run, intake against enrolment, and last year's pass rate."),
      p("results", "Results", "Results of the last semester and Intermediate exams, by programme."),
      p("placements-and-entrance", "Placements and Entrance", "Placements from the degree college and entrance results from the junior college."),
      p("affiliation-and-compliance", "Affiliation and Compliance", "Affiliations, accreditations and safety certificates across the group, with expiry dates."),
    ] },
    { key: "group-finance", label: "Group Finance", pages: [
      p("by-legal-entity", "By Legal Entity", "Income and spending rolled up by legal entity, then by institution. Each entity files its own accounts and audit."),
      p("fee-rule-templates", "Fee Rule Templates", "Fee rules the group sets. Each institution's Fee & Finance portal picks them up once adopted."),
    ] },
    { key: "policies-and-access", label: "Policies and Access", pages: [
      p("group-policies", "Group Policies", "Policies the group sets once and every institution adopts. See who has adopted each one and push it to the rest."),
      p("staff-movement", "Staff Movement", "Staff who move or are shared between institutions. HR in both schools is told through the help desk."),
      p("access-by-role", "Access by Role", "Who can see what across the group. A principal sees only their institution; a campus head only their campus; group roles see everything they're responsible for."),
    ] },
    { key: "consolidation", label: "Consolidation", pages: [
      p("consolidated-accounts", "Consolidated Accounts", "Each legal entity keeps its own books. Here they are added together and the transactions between entities are removed, so the group isn't counted twice."),
      p("consolidated-balance-sheet", "Consolidated Balance Sheet", "What the group owns and owes today, after removing loans between its entities. Surplus for the year is included in the funds."),
      p("between-entity-items", "Between-entity Items", "Transactions between the group's own entities. They are real in each entity's books but cancel out in the group totals."),
      p("trustee-statements", "Trustee Statements", "Statements for each entity's trustees and members, with registrations and audit status."),
    ] },
    { key: "capacity-planner", label: "Capacity Planner", pages: [
      p("demand-and-seats", "Demand and Seats", "Expected students each year against seats, including the projects already approved. Red means demand is more than seats: plan a block or a campus at least 2 years ahead."),
      p("capital-projects", "Capital Projects", "Approved building and capital projects: budget, money spent, progress and the next milestone."),
      p("new-campus-planner", "New Campus Planner", "Try out a new campus: change the numbers and see the classrooms, building cost, yearly surplus and how long it takes to pay back."),
    ] },
    { key: "operating-model", label: "Operating Model", pages: [
      p("shared-services", "Shared Services", "Services run once for the whole group and charged to each institution by a fair measure. Book the charges in each school's accounts."),
      p("central-procurement", "Central Procurement", "Contracts negotiated once for all institutions. The vendor joins each school's supplier list in its Inventory portal."),
      p("approval-matrix", "Approval Matrix", "Who approves what, by amount, as agreed for the group. Saving it tells each School Admin; the approval steps inside each portal are set there."),
      p("institution-targets", "Institution Targets", "Targets the board set for each institution for this year, and where each stands today."),
    ] },
  ] },
  branches: { label: "Branches", group: "Overview", sections: [
    { key: "branches", label: "Branches", pages: [
      p("branch-profiles", "Branch Profiles", "Each branch, who runs it, and how full it is."),
      p("scorecard", "Scorecard", "A one-line scorecard for each branch against the year's targets."),
      p("branch-transfers", "Branch Transfers", "Students moving between campuses. The School Admin records the move."),
    ] },
    { key: "branch-settings", label: "Branch Settings", pages: [
      p("branch-details", "Branch Details", "Rules for branch details. Each School Admin keeps them up to date."),
      p("branch-configuration", "Branch Configuration", "Rules for branch configuration. Changes apply straight away to every school."),
    ] },
  ] },
  academics: { label: "Academics", group: "Performance", sections: [
    { key: "academics", label: "Academics", pages: [p("results", "Results", "Average marks by branch across the year's tests."), p("attendance", "Attendance", "Student attendance by month for each branch."), p("holistic-progress-cards", "Holistic Progress Cards", "Progress on holistic progress cards this term, stage by stage.")] },
  ] },
  finance: { label: "Finance", group: "Performance", sections: [
    { key: "finance", label: "Finance", pages: [
      p("live-dashboard", "Live Dashboard", "Collections, outstanding, revenue and concessions for the Principal, Correspondent and Trust, refreshed every 30 seconds."),
      p("fee-collection", "Fee Collection", "Fee collection this year from Fee & Finance."),
      p("outstanding", "Outstanding", "Unpaid fees by branch. Fee & Finance sends reminders; the Principal approves concessions."),
      p("income-and-expenditure", "Income and Expenditure", "Consolidated income and expenditure this year, from each school's Fee & Finance accounts."),
    ] },
  ] },
  admissions: { label: "Admissions", group: "Performance", sections: [
    // the funnel, seat tracking and merit lists draw their own headings (the year, and their action button)
    { key: "admissions", label: "Admissions", pages: [p("funnel", "Funnel", ""), p("student-strength", "Student Strength", "Students on the rolls, class by class."), p("seat-matrix", "Seat Matrix", "Seats by class and category, with how many are confirmed."), p("seat-tracking", "Seat Tracking", ""), p("merit-lists", "Merit Lists", "")] },
  ] },
  staff: { label: "Staff & Payroll", group: "Performance", sections: [
    { key: "staff-payroll", label: "Staff and Payroll", pages: [
      p("staff", "Staff", "Staff strength by branch, from HR."),
      p("payroll", "Payroll", "Monthly payroll from HR, approved by Fee & Finance."),
      p("hr-analytics", "HR Analytics", "Headcount, attrition, payroll cost and leave, month by month. Figures update as HR records change."),
      p("statutory-compliance", "Statutory Compliance", "Every statutory payment and return HR is responsible for, with its due date and filing proof."),
      p("principals-leave", "Principal's Leave", "The Principal's own leave comes to the Chairman for approval."),
    ] },
  ] },
  operations: { label: "Operations", group: "Running the school", sections: [
    { key: "operations", label: "Operations", pages: [
      p("transport", "Transport", "School buses from the Transport portal."),
      p("hostel", "Hostel", "Boarding, from the Hostel portal."),
      p("library", "Library", "The central library, from the Library portal."),
      p("school-store", "School Store", "The school store: uniforms, books and kits, from the Inventory portal."),
      p("health-and-safety", "Health and Safety", "Health and gate safety today, from the Health and Security portals."),
      p("canteen-wallet", "Canteen Wallet", "Money parents have put into canteen wallets is held for them until it's spent."),
      p("houses", "Houses", ""),
    ] },
  ] },
  reports: { label: "Reports", group: "Insights", sections: [
    { key: "reports", label: "Reports", pages: [p("consolidated-reports", "Consolidated Reports", "Consolidated reports for committee meetings. Download as Excel, CSV or PDF."), p("committee-brief", "Committee Brief", "A one-page summary to take into the next management committee meeting.")] },
  ] },
  // open to every member whatever their role; these screens draw their own headings
  help: { label: "Help & Support", group: "Insights", sections: [
    { key: "help-centre", label: "Help Centre", pages: [p("help-centre", "Help Centre", "")] },
    { key: "contact", label: "Contact My Class Assist", pages: [p("contact", "Contact My Class Assist", "")] },
    { key: "my-tickets", label: "My Tickets", pages: [p("my-tickets", "My Tickets", "")] },
  ] },
};

export const sectionHref = (module: string, section: string) => `/management/${module}/${section}`;
