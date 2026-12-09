import type { ReactNode } from "react";
import { renderPage as renderSchoolPage } from "../../school/s/registry";
import { MyRequests, RaiseRequest } from "../../teacher/t/help-pages";
import { ComingUp, MonthView } from "../../teacher/t/cal-pages";
import { Claims, Payslips } from "../../teacher/t/profile-pages";
import { ExitClearance, Notifications, Overview, SentMessages } from "./dash-pages";
import { AccessionRegister, AddBook, AddCategory, BarcodeLabels, Catalogue, Categories, ScanLookup } from "./catalogue-pages";
import { IssueDesk, LibraryCards, MembersPage, OnLoan, Overdue, ReturnDesk, ReturnHistory } from "./circulation-pages";
import { FineRules, FinesDue, FinesSettled } from "./fine-pages";
import { Circulation, StockReport } from "./report-pages";
import { HelpCentre } from "@/components/admin/help-centre";

type Go = (tab: string, extra?: Record<string, string>) => void;

/** The screen for one page (tab) of one submenu. */
export function renderPage(module: string, section: string, page: string, go: Go, school?: [string, string]): ReactNode {
  const k = `${module}/${section}/${page}`;
  switch (k) {
    case "dashboard/library-dashboard/overview": return <Overview key={k} />;
    case "dashboard/library-dashboard/notifications": return <Notifications key={k} />;
    case "dashboard/library-dashboard/sent-messages": return <SentMessages key={k} />;
    case "dashboard/library-dashboard/staff-exit-clearance": return <ExitClearance key={k} />;
    case "dashboard/my-claims/submit-a-claim": return <Claims key={k} view="submit" go={go} />;
    case "dashboard/my-claims/my-claims": return <Claims key={k} view="list" go={go} empty="No claims yet." />;
    case "help/help-centre/help-centre": return <HelpCentre key={k} subtitle="Guides, answers and videos. Still stuck? Raise a request under Help Desk." />;
    case "help/help-desk/raise-a-request": return <RaiseRequest key={k} example="One line, for example: Barcode scanner not reading new books" />;
    case "help/help-desk/my-requests": return <MyRequests key={k} go={go} />;
    case "dashboard/school-calendar/month-view": return <MonthView key={k} />;
    case "dashboard/school-calendar/coming-up": return <ComingUp key={k} />;
    case "mywork/my-payslips/payslips": return <Payslips key={k} />;
    case "categories/categories/categories": return <Categories key={k} />;
    case "categories/categories/add-category": return <AddCategory key={k} go={go} />;
    case "books/books-accession/catalogue": return <Catalogue key={k} />;
    case "books/books-accession/add-book": return <AddBook key={k} />;
    case "books/books-accession/register": return <AccessionRegister key={k} />;
    case "barcodes/barcodes/labels": return <BarcodeLabels key={k} />;
    case "barcodes/barcodes/lookup": return <ScanLookup key={k} />;
    case "members/members/members": return <MembersPage key={k} />;
    case "members/members/cards": return <LibraryCards key={k} />;
    case "issue/issue-books/desk": return <IssueDesk key={k} />;
    case "issue/issue-books/on-loan": return <OnLoan key={k} />;
    case "returns/return-renew/desk": return <ReturnDesk key={k} />;
    case "returns/return-renew/overdue": return <Overdue key={k} />;
    case "returns/return-renew/history": return <ReturnHistory key={k} />;
    case "fines/fines/due": return <FinesDue key={k} />;
    case "fines/fines/settled": return <FinesSettled key={k} />;
    case "fines/fines/rules": return <FineRules key={k} />;
    case "reports/library-reports/circulation": return <Circulation key={k} />;
    case "reports/library-reports/stock": return <StockReport key={k} />;
  }
  return school ? renderSchoolPage(school[0], school[1], page) : null;
}
