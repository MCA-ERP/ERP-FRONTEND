/** The Parent portal menu: each module is a sidebar item, its sections are the links under it and the pages inside a
 *  section are its tabs. `needs` lists the plan modules (any one) a section needs; the backend checks the same. */
export interface MenuPage { key: string; title: string; needs?: string[] }
export interface MenuSection { key: string; label: string; pages: MenuPage[]; needs?: string[] }
export interface MenuModule { label: string; group: string; sections: MenuSection[] }

const TALK = ["notifications", "school_diary", "chat", "sms_whatsapp", "whatsapp", "email"];

export const MENU: Record<string, MenuModule> = {
  dashboard: { label: "Dashboard", group: "Overview", sections: [
    { key: "my-dashboard", label: "My Dashboard", pages: [
      { key: "student-overview", title: "Student Overview" }, { key: "attendance-summary", title: "Attendance Summary", needs: ["attendance"] }, { key: "academic-performance", title: "Academic Performance", needs: ["exams"] },
      { key: "fee-status", title: "Fee Status", needs: ["fees"] }, { key: "school-announcements", title: "School Announcements" }, { key: "upcoming-events", title: "Upcoming Events" }, { key: "notifications", title: "Alerts & Notifications" },
    ] },
    { key: "house-points", label: "House Points", needs: ["house_points", "activities_events"], pages: [{ key: "standings", title: "Standings" }] },
    { key: "school-calendar", label: "School Calendar", pages: [{ key: "month-view", title: "Month View" }, { key: "coming-up", title: "Coming Up" }] },
  ] },
  profile: { label: "Parent Profile", group: "Overview", sections: [
    { key: "parent-information", label: "Parent Information", pages: [{ key: "parent-master", title: "Parent Master" }, { key: "linked-students", title: "Linked Students" }] },
    { key: "privacy-consent", label: "Privacy and Consent", pages: [{ key: "my-consents", title: "My Consents" }] },
  ] },
  academics: { label: "Academics", group: "Learning", sections: [
    { key: "academic-records", label: "Academic Records", needs: ["exams"], pages: [
      { key: "report-cards", title: "View Report Cards" }, { key: "marks", title: "Subject-wise Marks" }, { key: "coscholastic", title: "Co-Scholastic Grades" }, { key: "exam-schedule", title: "Exam Schedule" },
      { key: "progress", title: "Progress Reports" }, { key: "holistic", title: "Holistic Progress Card" }, { key: "exam-seat", title: "Exam Seat" },
    ] },
    { key: "syllabus-progress", label: "Syllabus Progress", needs: ["academics"], pages: [{ key: "syllabus", title: "Subject Progress" }, { key: "subjects", title: "Subjects This Year" }] },
    { key: "class-timetable", label: "Class Timetable", needs: ["timetable"], pages: [{ key: "daily", title: "Daily" }, { key: "timetable", title: "Weekly" }] },
    { key: "competitive-prep", label: "Competitive Prep", needs: ["competitive_prep"], pages: [{ key: "competitive", title: "Readiness and Exams" }] },
  ] },
  attendance: { label: "Attendance", group: "Learning", sections: [
    { key: "attendance-record", label: "Attendance Records", needs: ["attendance"], pages: [{ key: "daily", title: "Daily Attendance" }, { key: "monthly", title: "Monthly Summary" }, { key: "leave", title: "Leave History" }, { key: "percentage", title: "Attendance Percentage" }, { key: "live", title: "Live Arrival Alerts" }] },
  ] },
  fees: { label: "Fees", group: "School & me", sections: [
    { key: "fee-status", label: "Fee Payments", needs: ["fees"], pages: [
      { key: "structure", title: "Fee Structure" }, { key: "paid", title: "Paid Fees" }, { key: "pending", title: "Pending Fees" }, { key: "receipts", title: "Download Receipts" },
      { key: "pay", title: "Online Payment" }, { key: "store", title: "School Store" }, { key: "concessions", title: "Request a Concession" }, { key: "my-concessions", title: "My Concession Requests" },
    ] },
    { key: "canteen-wallet", label: "Canteen Wallet", needs: ["fees"], pages: [{ key: "balance", title: "Balance and Top-up" }, { key: "transactions", title: "Transactions" }] },
  ] },
  requests: { label: "Requests", group: "School & me", sections: [
    { key: "my-requests", label: "Requests", pages: [
      { key: "transport", title: "Transport Change", needs: ["transport"] }, { key: "hostel", title: "Hostel Application", needs: ["hostel"] }, { key: "hostel-leave", title: "Outing & Home Leave", needs: ["hostel"] }, { key: "hostel-stay", title: "Hostel Stay", needs: ["hostel"] }, { key: "counselling", title: "Counselling" },
      { key: "medication", title: "Medication Consent", needs: ["health_welfare"] }, { key: "pickup", title: "Early Pickup" }, { key: "gate-pass", title: "Gate Pass" }, { key: "list", title: "My Requests" },
    ] },
  ] },
  communication: { label: "Communication", group: "School & me", sections: [
    { key: "messages", label: "School Communication", needs: TALK, pages: [{ key: "inbox", title: "Messages from School" }, { key: "write", title: "Teacher–Parent Communication" }, { key: "announcements", title: "Circulars & Notices" }, { key: "notifications", title: "SMS/Email Notifications" }] },
    { key: "notices", label: "School Diary", needs: TALK, pages: [{ key: "class-diary", title: "Class Diary" }, { key: "remarks", title: "Teacher Remarks" }] },
    { key: "meetings", label: "Parent–Teacher Meeting", needs: TALK, pages: [{ key: "ptm", title: "Book a Slot" }, { key: "bookings", title: "My Bookings" }] },
    { key: "chat", label: "Chat", needs: TALK, pages: [{ key: "chats", title: "Chats" }, { key: "files", title: "Shared Files" }] },
    { key: "surveys", label: "Surveys", needs: ["surveys"], pages: [{ key: "surveys", title: "Open Surveys" }] },
  ] },
  events: { label: "Events & Gallery", group: "School & me", sections: [
    { key: "events-gallery", label: "Events & RSVP", needs: ["activities_events", "photo_gallery"], pages: [{ key: "events", title: "Upcoming" }, { key: "registrations", title: "My Registrations" }] },
    { key: "photo-gallery", label: "Photo Gallery", needs: ["photo_gallery"], pages: [{ key: "gallery", title: "Photo Gallery" }] },
  ] },
  homework: { label: "Homework & Assignments", group: "School & me", sections: [
    { key: "homework", label: "Homework & Projects", needs: ["homework"], pages: [{ key: "homework", title: "Daily Homework" }, { key: "assignments", title: "Assignment Submission Status" }, { key: "submit", title: "Submit Work" }, { key: "projects", title: "Project Details" }, { key: "due", title: "Due Dates" }] },
  ] },
  online: { label: "Online Learning", group: "School & me", sections: [
    { key: "online-learning", label: "Classes, Tests & Materials", needs: ["online_classes", "homework"], pages: [{ key: "classes", title: "Online Classes" }, { key: "tests", title: "Online Tests" }, { key: "materials", title: "Study Materials" }] },
  ] },
  transport: { label: "Transport", group: "Care & services", sections: [
    { key: "school-bus", label: "School Bus", needs: ["transport"], pages: [{ key: "bus", title: "Bus Route Details" }, { key: "driver", title: "Driver Information" }, { key: "tracking", title: "Vehicle Tracking" }, { key: "updates", title: "Driver Updates" }, { key: "alerts", title: "Bus Alerts" }] },
  ] },
  health: { label: "Health", group: "Care & services", sections: [
    { key: "health-record", label: "Health Records", needs: ["health_welfare"], pages: [{ key: "record", title: "Height & Weight" }, { key: "blood", title: "Blood Group" }, { key: "notes", title: "Medical Notes" }, { key: "vaccines", title: "Vaccination Records" }] },
  ] },
  library: { label: "Library", group: "Care & services", sections: [
    { key: "library", label: "Library Books", needs: ["library"], pages: [{ key: "books", title: "Issued Books" }, { key: "due", title: "Due Dates" }, { key: "fines", title: "Fine Details" }] },
  ] },
  mess: { label: "Mess", group: "Care & services", sections: [
    { key: "mess", label: "Mess Menu", needs: ["cafeteria", "hostel"], pages: [{ key: "plan", title: "Daily Menu" }, { key: "menu", title: "Weekly Menu" }] },
  ] },
  help: { label: "Help & Support", group: "Care & services", sections: [
    { key: "help-centre", label: "Help Centre", pages: [{ key: "help-centre", title: "Help Centre" }] },
    { key: "help-desk", label: "Help Desk", pages: [{ key: "raise-a-request", title: "Raise a Request" }, { key: "my-requests", title: "My Requests" }] },
  ] },
};

export const sectionHref = (module: string, section: string, tab?: string) => `/parent/${module}/${section}${tab ? `?tab=${tab}` : ""}`;

/** The menu a school's plan allows: sections and tabs the plan does not include are left out. */
export function allowedMenu(has: (code: string) => boolean): [string, MenuModule][] {
  const ok = (needs?: string[]) => !needs || needs.some(has);
  return Object.entries(MENU).map(([k, m]) => [k, { ...m, sections: m.sections.filter((s) => ok(s.needs)).map((s) => ({ ...s, pages: s.pages.filter((p) => ok(p.needs)) })).filter((s) => s.pages.length) }] as [string, MenuModule]).filter(([, m]) => m.sections.length);
}
