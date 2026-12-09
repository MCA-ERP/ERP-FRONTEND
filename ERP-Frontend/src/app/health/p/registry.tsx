import type { ReactNode } from "react";
import { renderPage as renderSchoolPage } from "../../school/s/registry";
import { MyRequests, RaiseRequest } from "../../teacher/t/help-pages";
import { ComingUp, MonthView } from "../../teacher/t/cal-pages";
import { Claims, Payslips } from "../../teacher/t/profile-pages";
import { Notifications, Overview, SentMessages, Settings } from "./dash-pages";
import { Alerts, HealthProfiles, MedicationConsent, ParentConsents, Vaccinations } from "./record-pages";
import { CheckIn, IncidentReports, InfirmaryRegister, ReportIncident, Screening, SickRoom, VisitLog } from "./care-pages";
import { Appointments, Referrals, Requests, SessionRecords } from "./counselling-pages";
import { Downloads } from "./report-pages";
import { HelpCentre } from "@/components/admin/help-centre";

type Go = (tab: string, extra?: Record<string, string>) => void;

/** The screen for one page (tab) of one submenu. */
export function renderPage(module: string, section: string, page: string, go: Go, school?: [string, string]): ReactNode {
  const k = `${module}/${section}/${page}`;
  switch (k) {
    case "dashboard/health-dashboard/overview": return <Overview key={k} />;
    case "dashboard/health-dashboard/notifications": return <Notifications key={k} />;
    case "dashboard/health-dashboard/settings": return <Settings key={k} />;
    case "dashboard/health-dashboard/sent-messages": return <SentMessages key={k} />;
    case "dashboard/my-claims/submit-a-claim": return <Claims key={k} view="submit" go={go} />;
    case "dashboard/my-claims/my-claims": return <Claims key={k} view="list" go={go} empty="No claims yet." />;
    case "help/help-centre/help-centre": return <HelpCentre key={k} subtitle="Guides, answers and videos. Still stuck? Raise a request under Help Desk." />;
    case "help/help-desk/raise-a-request": return <RaiseRequest key={k} example="One line, for example: Infirmary fridge temperature alarm" />;
    case "help/help-desk/my-requests": return <MyRequests key={k} go={go} />;
    case "dashboard/school-calendar/month-view": return <MonthView key={k} />;
    case "dashboard/school-calendar/coming-up": return <ComingUp key={k} />;
    case "mywork/my-payslips/payslips": return <Payslips key={k} />;
    case "records/medical-records/profiles": return <HealthProfiles key={k} />;
    case "records/medical-records/alerts": return <Alerts key={k} />;
    case "records/medical-records/vaccinations": return <Vaccinations key={k} />;
    case "records/medical-records/medication": return <MedicationConsent key={k} />;
    case "records/medical-records/parent-consents": return <ParentConsents key={k} />;
    case "infirmary/infirmary/sick-room": return <SickRoom key={k} go={go} />;
    case "infirmary/infirmary/check-in": return <CheckIn key={k} go={go} />;
    case "infirmary/infirmary/register": return <InfirmaryRegister key={k} />;
    case "visits/health-visits/log": return <VisitLog key={k} />;
    case "visits/health-visits/screening": return <Screening key={k} />;
    case "incidents/incidents/register": return <IncidentReports key={k} />;
    case "incidents/incidents/report": return <ReportIncident key={k} go={go} />;
    case "counselling/counselling/appointments": return <Appointments key={k} />;
    case "counselling/counselling/records": return <SessionRecords key={k} />;
    case "counselling/counselling/referrals": return <Referrals key={k} />;
    case "counselling/counselling/requests": return <Requests key={k} />;
    case "reports/health-reports/downloads": return <Downloads key={k} />;
  }
  return school ? renderSchoolPage(school[0], school[1], page) : null;
}
