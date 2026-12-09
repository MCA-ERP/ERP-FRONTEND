import type { ReactNode } from "react";
import { renderPage as renderSchoolPage } from "../../school/s/registry";
import { MyRequests, RaiseRequest } from "../../teacher/t/help-pages";
import { ComingUp, MonthView } from "../../teacher/t/cal-pages";
import { Claims, Payslips } from "../../teacher/t/profile-pages";
import { ExitClearance, Notifications, Overview, Settings } from "./dash-pages";
import { AddItem, IssueItems, ItemsStock, Movements } from "./stock-pages";
import { AddSupplier, Onboarding, Scorecards, Suppliers } from "./supplier-pages";
import { Comparison, Matching, PurchaseOrders, Quotations, Requests } from "./buy-pages";
import { GoodsReceipts, RecordReceipt, Waiting } from "./receipt-pages";
import { AddAsset, AssetRegister, Locations, MovementHistory, WithStaff } from "./asset-pages";
import { Contracts, RepairRequests, Schedule } from "./maintenance-pages";
import { CounterSale, Kits, ParentOrders, Sales, Uniforms } from "./store-pages";
import { DepreciationReport, StockReport } from "./report-pages";
import { HelpCentre } from "@/components/admin/help-centre";

type Go = (tab: string, extra?: Record<string, string>) => void;

/** The screen for one page (tab) of one submenu. */
export function renderPage(module: string, section: string, page: string, go: Go, school?: [string, string]): ReactNode {
  const k = `${module}/${section}/${page}`;
  switch (k) {
    case "dashboard/store-dashboard/overview": return <Overview key={k} />;
    case "dashboard/store-dashboard/notifications": return <Notifications key={k} />;
    case "dashboard/store-dashboard/settings": return <Settings key={k} />;
    case "dashboard/store-dashboard/staff-exit-clearance": return <ExitClearance key={k} />;
    case "dashboard/my-claims/submit-a-claim": return <Claims key={k} view="submit" go={go} />;
    case "dashboard/my-claims/my-claims": return <Claims key={k} view="list" go={go} empty="No claims yet." />;
    case "help/help-centre/help-centre": return <HelpCentre key={k} subtitle="Guides, answers and videos. Still stuck? Raise a request under Help Desk." />;
    case "help/help-desk/raise-a-request": return <RaiseRequest key={k} example="One line, for example: Label printer out of ribbon" />;
    case "help/help-desk/my-requests": return <MyRequests key={k} go={go} />;
    case "dashboard/school-calendar/month-view": return <MonthView key={k} />;
    case "dashboard/school-calendar/coming-up": return <ComingUp key={k} />;
    case "mywork/my-payslips/payslips": return <Payslips key={k} />;
    case "stock/stock/items": return <ItemsStock key={k} go={go} />;
    case "stock/stock/issue": return <IssueItems key={k} />;
    case "stock/stock/movements": return <Movements key={k} />;
    case "stock/stock/add": return <AddItem key={k} />;
    case "school-store/school-store/uniforms": return <Uniforms key={k} />;
    case "school-store/school-store/kits": return <Kits key={k} />;
    case "school-store/school-store/counter": return <CounterSale key={k} />;
    case "school-store/school-store/sales": return <Sales key={k} />;
    case "school-store/school-store/orders": return <ParentOrders key={k} />;
    case "suppliers/suppliers/suppliers": return <Suppliers key={k} />;
    case "suppliers/suppliers/add": return <AddSupplier key={k} />;
    case "suppliers/vendor-management/onboarding": return <Onboarding key={k} />;
    case "suppliers/vendor-management/scorecards": return <Scorecards key={k} />;
    case "purchases/purchases/requests": return <Requests key={k} />;
    case "purchases/purchases/orders": return <PurchaseOrders key={k} />;
    case "purchases/quotations/rfqs": return <Quotations key={k} />;
    case "purchases/quotations/compare": return <Comparison key={k} />;
    case "purchases/invoice-matching/match": return <Matching key={k} />;
    case "goods-receipt/goods-receipt/waiting": return <Waiting key={k} go={go} />;
    case "goods-receipt/goods-receipt/record": return <RecordReceipt key={k} />;
    case "goods-receipt/goods-receipt/receipts": return <GoodsReceipts key={k} />;
    case "assets/assets/register": return <AssetRegister key={k} />;
    case "assets/assets/add": return <AddAsset key={k} />;
    case "allocation/asset-allocation/locations": return <Locations key={k} />;
    case "allocation/asset-allocation/staff": return <WithStaff key={k} />;
    case "allocation/asset-allocation/history": return <MovementHistory key={k} />;
    case "maintenance/maintenance/schedule": return <Schedule key={k} />;
    case "maintenance/maintenance/repairs": return <RepairRequests key={k} />;
    case "maintenance/maintenance/contracts": return <Contracts key={k} />;
    case "reports/store-reports/stock": return <StockReport key={k} />;
    case "reports/store-reports/depreciation": return <DepreciationReport key={k} />;
  }
  return school ? renderSchoolPage(school[0], school[1], page) : null;
}
