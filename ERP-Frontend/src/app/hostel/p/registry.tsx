import type { ReactNode } from "react";
import { renderPage as renderSchoolPage } from "../../school/s/registry";
import { MyRequests, RaiseRequest } from "../../teacher/t/help-pages";
import { ComingUp, MonthView } from "../../teacher/t/cal-pages";
import { Claims, Payslips } from "../../teacher/t/profile-pages";
import { Notifications, Overview, SentMessages, Settings } from "./dash-pages";
import { AddRooms, Beds, FloorPlan, Hostels, Rooms } from "./hostel-pages";
import { Applications, ParentApplications, Residents, RoomChanges } from "./allocation-pages";
import { Feedback, MealCount, MealPlans, WeeklyMenu } from "./mess-pages";
import { Sell, WalletPurchases } from "./canteen-pages";
import { Complaints } from "./complaint-pages";
import { Reports } from "./report-pages";
import { HelpCentre } from "@/components/admin/help-centre";

type Go = (tab: string, extra?: Record<string, string>) => void;

/** The screen for one page (tab) of one submenu. */
export function renderPage(module: string, section: string, page: string, go: Go, school?: [string, string]): ReactNode {
  const k = `${module}/${section}/${page}`;
  switch (k) {
    case "dashboard/hostel-dashboard/overview": return <Overview key={k} />;
    case "dashboard/hostel-dashboard/notifications": return <Notifications key={k} />;
    case "dashboard/hostel-dashboard/settings": return <Settings key={k} />;
    case "dashboard/hostel-dashboard/sent-messages": return <SentMessages key={k} />;
    case "dashboard/my-claims/submit-a-claim": return <Claims key={k} view="submit" go={go} />;
    case "dashboard/my-claims/my-claims": return <Claims key={k} view="list" go={go} empty="No claims yet." />;
    case "help/help-centre/help-centre": return <HelpCentre key={k} subtitle="Guides, answers and videos. Still stuck? Raise a request under Help Desk." />;
    case "help/help-desk/raise-a-request": return <RaiseRequest key={k} example="One line, for example: Water heater not working in Block B" />;
    case "help/help-desk/my-requests": return <MyRequests key={k} go={go} />;
    case "dashboard/school-calendar/month-view": return <MonthView key={k} />;
    case "dashboard/school-calendar/coming-up": return <ComingUp key={k} />;
    case "mywork/my-payslips/payslips": return <Payslips key={k} />;
    case "hostels/hostels/hostels": return <Hostels key={k} go={go} />;
    case "hostels/hostels/floor-plan": return <FloorPlan key={k} />;
    case "hostels/hostels/add-rooms": return <AddRooms key={k} />;
    case "rooms/rooms-beds/rooms": return <Rooms key={k} />;
    case "rooms/rooms-beds/beds": return <Beds key={k} />;
    case "allocation/student-allocation/applications": return <Applications key={k} />;
    case "allocation/student-allocation/residents": return <Residents key={k} />;
    case "allocation/student-allocation/changes": return <RoomChanges key={k} />;
    case "allocation/student-allocation/parent-app": return <ParentApplications key={k} />;
    case "mess/mess/weekly-menu": return <WeeklyMenu key={k} />;
    case "mess/mess/meal-count": return <MealCount key={k} />;
    case "mess/mess/meal-plans": return <MealPlans key={k} />;
    case "mess/mess/feedback": return <Feedback key={k} />;
    case "mess/canteen-counter/sell": return <Sell key={k} />;
    case "mess/canteen-counter/wallet": return <WalletPurchases key={k} />;
    case "complaints/complaints/complaints": return <Complaints key={k} />;
    case "reports/hostel-reports/reports": return <Reports key={k} />;
  }
  return school ? renderSchoolPage(school[0], school[1], page) : null;
}
