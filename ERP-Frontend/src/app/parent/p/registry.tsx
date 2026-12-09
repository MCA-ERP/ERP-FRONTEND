import type { ReactNode } from "react";
import { MyRequests, RaiseRequest } from "../../teacher/t/help-pages";
import { ComingUp, MonthView } from "../../teacher/t/cal-pages";
import { AcademicPerformance, AttendanceSummary, FeeStatusTab, HousePoints, Notifications, SchoolAnnouncements, StudentOverview, UpcomingEvents } from "./dash-pages";
import { LinkedStudents, MyConsents, ParentMaster } from "./profile-pages";
import { CoScholastic, ExamSchedule, ProgressReports, ReportCards, SubjectMarks } from "./academic-pages";
import { Competitive, DailyTimetable, ExamSeat, HolisticCard, SubjectProgress, SubjectsThisYear, WeeklyTimetable } from "./academic-more";
import { AttendancePercentage, DailyAttendance, LeaveHistory, LiveAlerts, MonthlySummary } from "./attendance-pages";
import { FeeStructure, MyConcessions, OnlinePayment, PaidFees, PendingFees, Receipts, RequestConcession, SchoolStore } from "./fee-pages";
import { DailyHomework, DueDates, OnlineClasses, OnlineTests, Projects, StudyMaterials, SubmissionStatus, SubmitWork } from "./study-pages";
import { BloodGroup, BookDueDates, BusAlerts, BusRoute, DriverInfo, DriverUpdates, FineDetails, HeightWeight, IssuedBooks, MedicalNotes, PhotoGallery, Vaccinations, VehicleTracking } from "./care-more";
import { BookSlot, Chats, Circulars, ClassDiary, FromSchool, MyBookings, Notifications as SmsNotifications, SharedFiles, Surveys, TeacherRemarks, TeacherThread } from "./comm-pages";
import { MyRegistrations, UpcomingEvents as ComingEvents } from "./event-pages";
import { HostelStay } from "./hostel-pages";
import { Counselling, EarlyPickup, GatePasses, HostelApplication, HostelLeave, MedicationConsent, MyOfficeRequests, TransportChange, WalletBalance, WalletTransactions } from "./wallet-requests";
import { DailyMenu, WeeklyMenu } from "./care-pages";
import { useParent } from "../context";
import { HelpCentre } from "@/components/admin/help-centre";

type Go = (tab: string) => void;

/** The shared help desk form, with the parent's "For which child?". */
function ParentRaise() {
  const { me, child } = useParent();
  return <RaiseRequest forChildren={{ options: me.children.map((c) => [c.id, [c.name, c.class_label].filter(Boolean).join(" · ")] as [string, string]), initial: child?.id ?? "" }} />;
}
const CALENDAR = "Holidays, exams, parent–teacher meetings, events and fee due dates in one place.";

const PAGES: Record<string, (go: Go) => ReactNode> = {
  "dashboard/my-dashboard/student-overview": () => <StudentOverview />,
  "dashboard/my-dashboard/attendance-summary": () => <AttendanceSummary />,
  "dashboard/my-dashboard/academic-performance": () => <AcademicPerformance />,
  "dashboard/my-dashboard/fee-status": () => <FeeStatusTab />,
  "dashboard/my-dashboard/school-announcements": () => <SchoolAnnouncements />,
  "dashboard/my-dashboard/upcoming-events": () => <UpcomingEvents />,
  "dashboard/my-dashboard/notifications": () => <Notifications />,
  "dashboard/house-points/standings": () => <HousePoints />,
  "help/help-centre/help-centre": () => <HelpCentre subtitle="Guides, answers and videos. Still stuck? Raise a request under Help Desk." />,
  "help/help-desk/raise-a-request": () => <ParentRaise />,
  "help/help-desk/my-requests": (go) => <MyRequests go={go} />,
  "dashboard/school-calendar/month-view": () => <MonthView subtitle={CALENDAR} />,
  "dashboard/school-calendar/coming-up": () => <ComingUp />,
  "profile/parent-information/parent-master": () => <ParentMaster />,
  "profile/parent-information/linked-students": () => <LinkedStudents />,
  "profile/privacy-consent/my-consents": () => <MyConsents />,
  "academics/academic-records/report-cards": () => <ReportCards />,
  "academics/academic-records/marks": () => <SubjectMarks />,
  "academics/academic-records/coscholastic": () => <CoScholastic />,
  "academics/academic-records/exam-schedule": () => <ExamSchedule />,
  "academics/academic-records/progress": () => <ProgressReports />,
  "academics/academic-records/holistic": () => <HolisticCard />,
  "academics/academic-records/exam-seat": () => <ExamSeat />,
  "academics/syllabus-progress/syllabus": () => <SubjectProgress />,
  "academics/syllabus-progress/subjects": () => <SubjectsThisYear />,
  "academics/class-timetable/daily": () => <DailyTimetable />,
  "academics/class-timetable/timetable": () => <WeeklyTimetable />,
  "academics/competitive-prep/competitive": () => <Competitive />,
  "attendance/attendance-record/daily": () => <DailyAttendance />,
  "attendance/attendance-record/monthly": () => <MonthlySummary />,
  "attendance/attendance-record/leave": () => <LeaveHistory />,
  "attendance/attendance-record/percentage": () => <AttendancePercentage />,
  "attendance/attendance-record/live": () => <LiveAlerts />,
  "fees/fee-status/structure": () => <FeeStructure />,
  "fees/fee-status/paid": () => <PaidFees />,
  "fees/fee-status/pending": () => <PendingFees />,
  "fees/fee-status/receipts": () => <Receipts />,
  "fees/fee-status/pay": () => <OnlinePayment />,
  "fees/fee-status/store": () => <SchoolStore />,
  "fees/fee-status/concessions": () => <RequestConcession />,
  "fees/fee-status/my-concessions": () => <MyConcessions />,
  "fees/canteen-wallet/balance": () => <WalletBalance />,
  "fees/canteen-wallet/transactions": () => <WalletTransactions />,
  "requests/my-requests/transport": () => <TransportChange />,
  "requests/my-requests/hostel": () => <HostelApplication />,
  "requests/my-requests/hostel-leave": () => <HostelLeave />,
  "requests/my-requests/hostel-stay": () => <HostelStay />,
  "requests/my-requests/counselling": () => <Counselling />,
  "requests/my-requests/medication": () => <MedicationConsent />,
  "requests/my-requests/pickup": () => <EarlyPickup />,
  "requests/my-requests/gate-pass": () => <GatePasses />,
  "requests/my-requests/list": () => <MyOfficeRequests />,
  "communication/messages/inbox": () => <FromSchool />,
  "communication/messages/write": () => <TeacherThread />,
  "communication/messages/announcements": () => <Circulars />,
  "communication/messages/notifications": () => <SmsNotifications />,
  "communication/notices/class-diary": () => <ClassDiary />,
  "communication/notices/remarks": () => <TeacherRemarks />,
  "communication/meetings/ptm": () => <BookSlot />,
  "communication/meetings/bookings": () => <MyBookings />,
  "communication/chat/chats": () => <Chats />,
  "communication/chat/files": () => <SharedFiles />,
  "communication/surveys/surveys": () => <Surveys />,
  "events/events-gallery/events": () => <ComingEvents />,
  "events/events-gallery/registrations": () => <MyRegistrations />,
  "events/photo-gallery/gallery": () => <PhotoGallery />,
  "homework/homework/homework": () => <DailyHomework />,
  "homework/homework/assignments": () => <SubmissionStatus />,
  "homework/homework/submit": () => <SubmitWork />,
  "homework/homework/projects": () => <Projects />,
  "homework/homework/due": () => <DueDates />,
  "online/online-learning/classes": () => <OnlineClasses />,
  "online/online-learning/tests": () => <OnlineTests />,
  "online/online-learning/materials": () => <StudyMaterials />,
  "transport/school-bus/bus": () => <BusRoute />,
  "transport/school-bus/driver": () => <DriverInfo />,
  "transport/school-bus/tracking": () => <VehicleTracking />,
  "transport/school-bus/updates": () => <DriverUpdates />,
  "transport/school-bus/alerts": () => <BusAlerts />,
  "health/health-record/record": () => <HeightWeight />,
  "health/health-record/blood": () => <BloodGroup />,
  "health/health-record/notes": () => <MedicalNotes />,
  "health/health-record/vaccines": () => <Vaccinations />,
  "library/library/books": () => <IssuedBooks />,
  "library/library/due": () => <BookDueDates />,
  "library/library/fines": () => <FineDetails />,
  "mess/mess/plan": () => <DailyMenu />,
  "mess/mess/menu": () => <WeeklyMenu />,
};

/** The screen for one page (tab) of one submenu. */
export function renderPage(module: string, section: string, page: string, go: Go): ReactNode {
  return PAGES[`${module}/${section}/${page}`]?.(go) ?? null;
}
