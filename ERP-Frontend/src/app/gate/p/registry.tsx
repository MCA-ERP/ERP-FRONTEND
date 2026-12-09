import type { ReactNode } from "react";
import { renderPage as renderSchoolPage } from "../../school/s/registry";
import { MyRequests, RaiseRequest } from "../../teacher/t/help-pages";
import { ComingUp, MonthView } from "../../teacher/t/cal-pages";
import { Claims, Payslips } from "../../teacher/t/profile-pages";
import { Notifications, Overview, SentMessages, Settings } from "./dash-pages";
import { VisitorPage } from "./visitor-pages";
import { PassPage } from "./pass-pages";
import { MovementPage } from "./movement-pages";
import { EmergencyPage } from "./emergency-pages";
import { ReportPage } from "./report-pages";
import { HelpCentre } from "@/components/admin/help-centre";

type Go = (tab: string, extra?: Record<string, string>) => void;

/** The screen for one page (tab) of one submenu. */
export function renderPage(module: string, section: string, page: string, go: Go, school?: [string, string]): ReactNode {
  const k = `${module}/${section}/${page}`;
  switch (k) {
    case "dashboard/gate-dashboard/overview": return <Overview key={k} />;
    case "dashboard/gate-dashboard/notifications": return <Notifications key={k} />;
    case "dashboard/gate-dashboard/settings": return <Settings key={k} />;
    case "dashboard/gate-dashboard/sent-messages": return <SentMessages key={k} />;
    case "dashboard/my-claims/submit-a-claim": return <Claims key={k} view="submit" go={go} />;
    case "dashboard/my-claims/my-claims": return <Claims key={k} view="list" go={go} empty="No claims yet." />;
    case "help/help-centre/help-centre": return <HelpCentre key={k} subtitle="Guides, answers and videos. Still stuck? Raise a request under Help Desk." />;
    case "help/help-desk/raise-a-request": return <RaiseRequest key={k} example="One line, for example: Gate camera 2 not recording" />;
    case "help/help-desk/my-requests": return <MyRequests key={k} go={go} />;
    case "dashboard/school-calendar/month-view": return <MonthView key={k} />;
    case "dashboard/school-calendar/coming-up": return <ComingUp key={k} />;
    case "mywork/my-payslips/payslips": return <Payslips key={k} />;
    case "visitors/visitors/check-in": return <VisitorPage key={k} tab="check-in" />;
    case "visitors/visitors/in-campus": return <VisitorPage key={k} tab="in-campus" />;
    case "visitors/visitors/visitor-register": return <VisitorPage key={k} tab="visitor-register" />;
    case "visitors/visitors/watch-list": return <VisitorPage key={k} tab="watch-list" />;
    case "passes/gate-passes/student-passes": return <PassPage key={k} tab="student-passes" />;
    case "passes/gate-passes/staff-passes": return <PassPage key={k} tab="staff-passes" />;
    case "passes/gate-passes/material-passes": return <PassPage key={k} tab="material-passes" />;
    case "passes/gate-passes/pickup-requests": return <PassPage key={k} tab="pickup-requests" />;
    case "movement/movement/on-campus": return <MovementPage key={k} tab="on-campus" />;
    case "movement/movement/staff-in-out": return <MovementPage key={k} tab="staff-in-out" />;
    case "movement/movement/late-arrivals": return <MovementPage key={k} tab="late-arrivals" />;
    case "movement/movement/gate-log": return <MovementPage key={k} tab="gate-log" />;
    case "emergency/emergency/contacts": return <EmergencyPage key={k} tab="contacts" />;
    case "emergency/emergency/student-contacts": return <EmergencyPage key={k} tab="student-contacts" />;
    case "emergency/emergency/alerts": return <EmergencyPage key={k} tab="alerts" />;
    case "reports/gate-reports/visitors": return <ReportPage key={k} tab="visitors" />;
    case "reports/gate-reports/downloads": return <ReportPage key={k} tab="downloads" />;
  }
  return school ? renderSchoolPage(school[0], school[1], page) : null;
}
