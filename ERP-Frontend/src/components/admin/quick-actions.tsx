"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BadgeCheck,
  BadgePercent,
  BarChart3,
  BedDouble,
  BellRing,
  BookOpen,
  BookOpenCheck,
  Boxes,
  Briefcase,
  Building2,
  Bus,
  CalendarCheck,
  CalendarRange,
  CalendarX,
  ClipboardCheck,
  ClipboardList,
  Clock,
  CreditCard,
  FilePlus2,
  FileSearch,
  FileSpreadsheet,
  FileText,
  FolderHeart,
  Gift,
  Globe,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  HelpCircle,
  IdCard,
  IndianRupee,
  Landmark,
  Laptop,
  LayoutDashboard,
  LayoutGrid,
  Library,
  LifeBuoy,
  LogIn,
  MapPin,
  Megaphone,
  MessageSquare,
  MessageSquareWarning,
  MessagesSquare,
  Monitor,
  NotebookPen,
  Package,
  PackageCheck,
  PieChart,
  QrCode,
  Receipt,
  Repeat,
  RotateCcw,
  Route,
  ScrollText,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Siren,
  Stethoscope,
  Store,
  Ticket,
  TrendingUp,
  Trophy,
  Truck,
  Upload,
  UserCheck,
  UserPlus,
  UserRound,
  UserSearch,
  Users,
  UsersRound,
  UtensilsCrossed,
  Wallet,
  Wrench,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Modal } from "@/components/admin/ui";

/** Quick actions and recent pages, opened from the top bar. Used by every portal. */
export interface QuickAction { label: string; mark: string; href: string }
export interface Recent { href: string; label: string }
/** `since`: opens since the page last moved to the front; `promoted`: when it last did. */
interface UsageEntry { since?: number; promoted?: number; label: string }
type UsageMap = Record<string, UsageEntry>;

const MAX_ITEMS = 4;
/** Every time a page has been opened this many times it moves to the front of the quick actions. */
export const MIN_OPENS = 3;
// each portal's landing page: opened all day, so it never takes a quick action's place
const LANDING = /^\/[a-z-]+\/dashboard\/(main-dashboard|my-dashboard|finance-dashboard|admissions-dashboard|application-status|overview|hr-dashboard|transport-dashboard|gate-dashboard|library-dashboard|health-dashboard|hostel-dashboard|group-dashboard)$/;
const CHANGE_EVENT = "quick-actions-updated";
const key = (portal: string) => `recent-pages:${portal}`;
const usageKey = (portal: string) => `action-usage:${portal}`;
export const basePath = (href: string) => href.split("?")[0];

/** By what the action is called: the first of these whose words appear in the label. Every portal's actions look different from each other. */
const LABEL_META: { words: string[]; Icon: LucideIcon; bg: string; color: string }[] = [
  { words: ["school application"], Icon: ClipboardList, bg: "#fae8ff", color: "#c026d3" },
  { words: ["schools"], Icon: Building2, bg: "#dbeafe", color: "#2563eb" },
  { words: ["subscription"], Icon: Repeat, bg: "#ede9fe", color: "#7c3aed" },
  { words: ["support ticket","help desk"], Icon: LifeBuoy, bg: "#ffe4e6", color: "#e11d48" },
  { words: ["users","members","visitors"], Icon: Users, bg: "#e0e7ff", color: "#4f46e5" },
  { words: ["payments"], Icon: IndianRupee, bg: "#dcfce7", color: "#16a34a" },
  { words: ["receipts"], Icon: Receipt, bg: "#ccfbf1", color: "#0d9488" },
  { words: ["overdue"], Icon: BellRing, bg: "#ffedd5", color: "#ea580c" },
  { words: ["invoice"], Icon: FilePlus2, bg: "#e0f2fe", color: "#0284c7" },
  { words: ["fine"], Icon: AlertTriangle, bg: "#fef3c7", color: "#d97706" },
  { words: ["concession"], Icon: BadgePercent, bg: "#fce7f3", color: "#db2777" },
  { words: ["expense"], Icon: CreditCard, bg: "#f1f5f9", color: "#475569" },
  { words: ["online application"], Icon: Globe, bg: "#cffafe", color: "#0891b2" },
  { words: ["verification","approval centre"], Icon: BadgeCheck, bg: "#d1fae5", color: "#059669" },
  { words: ["test and interview","assessment"], Icon: MessagesSquare, bg: "#ede9fe", color: "#7c3aed" },
  { words: ["merit"], Icon: Trophy, bg: "#fef9c3", color: "#ca8a04" },
  { words: ["offers"], Icon: Gift, bg: "#fce7f3", color: "#db2777" },
  { words: ["seat"], Icon: LayoutGrid, bg: "#e0e7ff", color: "#4f46e5" },
  { words: ["add staff"], Icon: UserPlus, bg: "#ffedd5", color: "#ea580c" },
  { words: ["leave"], Icon: CalendarX, bg: "#fef3c7", color: "#d97706" },
  { words: ["staff attendance","bus attendance","student attendance","mark attendance","attendance"], Icon: CalendarCheck, bg: "#d1fae5", color: "#059669" },
  { words: ["run payroll","payroll"], Icon: Wallet, bg: "#e0f2fe", color: "#0284c7" },
  { words: ["payslip"], Icon: ScrollText, bg: "#ccfbf1", color: "#0d9488" },
  { words: ["vacanc"], Icon: Briefcase, bg: "#fef3c7", color: "#d97706" },
  { words: ["candidate"], Icon: UserSearch, bg: "#e0e7ff", color: "#4f46e5" },
  { words: ["group overview"], Icon: LayoutDashboard, bg: "#e0f2fe", color: "#0284c7" },
  { words: ["finance","fee overview"], Icon: Landmark, bg: "#dcfce7", color: "#16a34a" },
  { words: ["academics","subjects"], Icon: BookOpen, bg: "#fce7f3", color: "#db2777" },
  { words: ["staff and payroll"], Icon: Wallet, bg: "#ffedd5", color: "#ea580c" },
  { words: ["drill"], Icon: Search, bg: "#f1f5f9", color: "#475569" },
  { words: ["academic year"], Icon: CalendarRange, bg: "#fce7f3", color: "#db2777" },
  { words: ["circulars"], Icon: Megaphone, bg: "#e0f2fe", color: "#0284c7" },
  { words: ["concern","complaint"], Icon: MessageSquareWarning, bg: "#ffe4e6", color: "#e11d48" },
  { words: ["check in"], Icon: LogIn, bg: "#d1fae5", color: "#059669" },
  { words: ["timetable"], Icon: Clock, bg: "#e0f2fe", color: "#0284c7" },
  { words: ["homework"], Icon: NotebookPen, bg: "#ede9fe", color: "#7c3aed" },
  { words: ["messages","message a teacher","parent messages","parent updates"], Icon: MessageSquare, bg: "#e0f2fe", color: "#0284c7" },
  { words: ["gate pass"], Icon: Ticket, bg: "#fef9c3", color: "#ca8a04" },
  { words: ["movement"], Icon: ArrowLeftRight, bg: "#cffafe", color: "#0891b2" },
  { words: ["emergency"], Icon: Siren, bg: "#ffe4e6", color: "#e11d48" },
  { words: ["health visit"], Icon: Stethoscope, bg: "#ffe4e6", color: "#e11d48" },
  { words: ["infirmary","rooms and beds"], Icon: BedDouble, bg: "#f3e8ff", color: "#7e22ce" },
  { words: ["medical"], Icon: FolderHeart, bg: "#fce7f3", color: "#db2777" },
  { words: ["incident"], Icon: AlertTriangle, bg: "#fef3c7", color: "#d97706" },
  { words: ["counselling"], Icon: HeartHandshake, bg: "#fae8ff", color: "#c026d3" },
  { words: ["student allocation","manage staff"], Icon: UserCheck, bg: "#ffedd5", color: "#ea580c" },
  { words: ["mess"], Icon: UtensilsCrossed, bg: "#fef3c7", color: "#d97706" },
  { words: ["canteen","school store"], Icon: Store, bg: "#fef9c3", color: "#ca8a04" },
  { words: ["hostels"], Icon: Building2, bg: "#f3e8ff", color: "#7e22ce" },
  { words: ["stock"], Icon: Boxes, bg: "#f1f5f9", color: "#475569" },
  { words: ["purchases"], Icon: ShoppingCart, bg: "#dbeafe", color: "#2563eb" },
  { words: ["quotation"], Icon: FileSearch, bg: "#e0e7ff", color: "#4f46e5" },
  { words: ["goods receipt"], Icon: PackageCheck, bg: "#dcfce7", color: "#16a34a" },
  { words: ["asset"], Icon: Laptop, bg: "#ede9fe", color: "#7c3aed" },
  { words: ["maintenance"], Icon: Wrench, bg: "#f1f5f9", color: "#475569" },
  { words: ["suppliers"], Icon: Truck, bg: "#ffedd5", color: "#ea580c" },
  { words: ["issue books"], Icon: BookOpenCheck, bg: "#dcfce7", color: "#16a34a" },
  { words: ["return and renew"], Icon: RotateCcw, bg: "#e0f2fe", color: "#0284c7" },
  { words: ["books and accession"], Icon: Library, bg: "#d1fae5", color: "#059669" },
  { words: ["barcode"], Icon: QrCode, bg: "#f1f5f9", color: "#475569" },
  { words: ["trip tracking"], Icon: MapPin, bg: "#ffe4e6", color: "#e11d48" },
  { words: ["routes"], Icon: Route, bg: "#dbeafe", color: "#2563eb" },
  { words: ["vehicles","school bus"], Icon: Bus, bg: "#fef9c3", color: "#ca8a04" },
  { words: ["drivers"], Icon: IdCard, bg: "#e0f2fe", color: "#0284c7" },
  { words: ["transport fees","pay fees","fees and payment","collect fee"], Icon: IndianRupee, bg: "#dcfce7", color: "#16a34a" },
  { words: ["report cards"], Icon: Award, bg: "#fef9c3", color: "#ca8a04" },
  { words: ["make a request"], Icon: Send, bg: "#e0e7ff", color: "#4f46e5" },
  { words: ["upload"], Icon: Upload, bg: "#cffafe", color: "#0891b2" },
  { words: ["my application"], Icon: FileText, bg: "#e0f2fe", color: "#0284c7" },
  { words: ["exam"], Icon: ClipboardCheck, bg: "#fef3c7", color: "#d97706" },
  { words: ["reports"], Icon: BarChart3, bg: "#ede9fe", color: "#7c3aed" },
  { words: ["applications","admission review"], Icon: ClipboardList, bg: "#fae8ff", color: "#c026d3" },
  { words: ["new enquiry","enquir"], Icon: HelpCircle, bg: "#ffe4e6", color: "#e11d48" },
  { words: ["add student"], Icon: UserPlus, bg: "#dbeafe", color: "#2563eb" },
  { words: ["add parent"], Icon: UsersRound, bg: "#e0e7ff", color: "#4f46e5" },
  { words: ["library"], Icon: Library, bg: "#d1fae5", color: "#059669" },
  { words: ["transport"], Icon: Bus, bg: "#fef9c3", color: "#ca8a04" },
];

// Specific page/section patterns come FIRST so sub-pages get distinct icons before broad module fallbacks.
const MODULE_META: { match: RegExp; Icon: LucideIcon; bg: string; color: string }[] = [
  { match: /add[- ]student|student[- ]registration/i, Icon: UserPlus, bg: "#dbeafe", color: "#2563eb" },
  { match: /student[- ]statistics/i, Icon: PieChart, bg: "#e0e7ff", color: "#4f46e5" },
  { match: /student[- ]profile|personal[- ]details/i, Icon: IdCard, bg: "#e0f2fe", color: "#0284c7" },
  { match: /student[- ]directory/i, Icon: Users, bg: "#dbeafe", color: "#2563eb" },
  { match: /staff[- ]statistics/i, Icon: BarChart3, bg: "#ffedd5", color: "#ea580c" },
  { match: /employee[- ]directory|manage[- ]staff/i, Icon: UserCheck, bg: "#ffedd5", color: "#ea580c" },
  { match: /admission[- ]overview/i, Icon: TrendingUp, bg: "#fce7f3", color: "#db2777" },
  { match: /admission[- ]application/i, Icon: ClipboardList, bg: "#fae8ff", color: "#c026d3" },
  { match: /admission[- ]enquir|new[- ]enquir/i, Icon: HelpCircle, bg: "#fff1f2", color: "#e11d48" },
  { match: /student/i, Icon: Users, bg: "#dbeafe", color: "#2563eb" },
  { match: /parent|family/i, Icon: UsersRound, bg: "#e0e7ff", color: "#4f46e5" },
  { match: /fee|collect|invoice|payment/i, Icon: IndianRupee, bg: "#dcfce7", color: "#16a34a" },
  { match: /attend/i, Icon: CalendarCheck, bg: "#d1fae5", color: "#059669" },
  { match: /admi|enquir|lead|apply/i, Icon: FileSpreadsheet, bg: "#fce7f3", color: "#db2777" },
  { match: /hr|staff|employee|recruit|teacher/i, Icon: GraduationCap, bg: "#ffedd5", color: "#ea580c" },
  { match: /payroll|salary|payslip/i, Icon: Wallet, bg: "#f0f9ff", color: "#0369a1" },
  { match: /report|analytics/i, Icon: BarChart3, bg: "#ede9fe", color: "#7c3aed" },
  { match: /academic|class|subject|syllabus/i, Icon: BookOpen, bg: "#fce7f3", color: "#db2777" },
  { match: /library|book/i, Icon: Library, bg: "#f0fdf4", color: "#15803d" },
  { match: /transport|vehicle|route|driver/i, Icon: Bus, bg: "#fef9c3", color: "#ca8a04" },
  { match: /exam|result|grade/i, Icon: ClipboardCheck, bg: "#fef3c7", color: "#d97706" },
  { match: /timetable|schedule/i, Icon: Clock, bg: "#e0f2fe", color: "#0284c7" },
  { match: /comm|circular|notice|announc|sms|whatsapp|email/i, Icon: MessageSquare, bg: "#e0f2fe", color: "#026f9b" },
  { match: /hostel/i, Icon: BedDouble, bg: "#f3e8ff", color: "#7e22ce" },
  { match: /visitor/i, Icon: ShieldCheck, bg: "#ecfeff", color: "#0891b2" },
  { match: /health/i, Icon: HeartPulse, bg: "#ffe4e6", color: "#e11d48" },
  { match: /cert/i, Icon: Award, bg: "#fef9c3", color: "#ca8a04" },
  { match: /activit|sport|event/i, Icon: Trophy, bg: "#ffedd5", color: "#ea580c" },
  { match: /invent|asset/i, Icon: Package, bg: "#f1f5f9", color: "#475569" },
  { match: /lms|homework|assign/i, Icon: Monitor, bg: "#ede9fe", color: "#6d28d9" },
  { match: /front-office/i, Icon: Landmark, bg: "#e0f2fe", color: "#026f9b" },
  { match: /setting|config/i, Icon: Settings, bg: "#f1f5f9", color: "#475569" },
  { match: /profile/i, Icon: UserRound, bg: "#e0f2fe", color: "#0284c7" },
  { match: /work|leave/i, Icon: Briefcase, bg: "#fef3c7", color: "#b45309" },
  { match: /dashboard|overview/i, Icon: LayoutDashboard, bg: "#dceff9", color: "#026f9b" },
];

/** Returns a suitable Lucide icon and soft badge colors for any portal route/label. */
export function iconForRoute(href: string, label = ""): { Icon: LucideIcon; bg: string; color: string } {
  const name = label.toLowerCase();
  for (const m of LABEL_META) if (m.words.some((w) => name.includes(w))) return { Icon: m.Icon, bg: m.bg, color: m.color };
  const hay = `${href} ${label}`;
  for (const m of MODULE_META) {
    if (m.match.test(hay)) return { Icon: m.Icon, bg: m.bg, color: m.color };
  }
  return { Icon: FileText, bg: "#dceff9", color: "#026f9b" };
}

const read = (portal: string): Recent[] => {
  try {
    const v = JSON.parse(localStorage.getItem(key(portal)) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x && typeof x.href === "string" && typeof x.label === "string").slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
};

const readUsage = (portal: string): UsageMap => {
  try {
    const v = JSON.parse(localStorage.getItem(usageKey(portal)) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as UsageMap) : {};
  } catch {
    return {};
  }
};

const labelOf = (path: string) =>
  path.split("/").filter(Boolean).slice(1).slice(-1).map((s) => s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()))[0] ?? "Dashboard";

const bumpUsage = (portal: string, href: string, label?: string) => {
  const p = basePath(href);
  if (!p) return;
  try {
    const map = readUsage(portal);
    const prev = map[p];
    const since = (prev?.since ?? 0) + 1;
    const due = since >= MIN_OPENS;
    map[p] = { since: due ? 0 : since, promoted: due ? Date.now() : prev?.promoted, label: label || prev?.label || labelOf(p) };
    localStorage.setItem(usageKey(portal), JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: portal }));
  } catch { /* storage unavailable */ }
};

// the page already counted, so one visit is never counted twice
let counted = "";

/** Put once in a portal's layout: remembers the 4 latest pages and tracks page usage frequency in this browser. */
export function RecordPage({ portal, home }: { portal: string; home: string }) {
  const path = usePathname();
  useEffect(() => {
    if (!path || counted === `${portal}:${path}`) return;
    counted = `${portal}:${path}`;
    if (path === home) return;
    try {
      const label = labelOf(path);
      const list = read(portal).filter((r) => r.href !== path);
      localStorage.setItem(key(portal), JSON.stringify([{ href: path, label }, ...list].slice(0, MAX_ITEMS)));
      if (!LANDING.test(path)) bumpUsage(portal, path, label);
    } catch { /* storage unavailable */ }
  }, [path, portal, home]);
  return null;
}

/**
 * The quick actions in order, and the recent pages. The page that most recently reached MIN_OPENS opens comes first, then
 * the ones that did so before it; everything else keeps the order it was listed in.
 */
export function useQuickActions(portal: string, actions: QuickAction[], limit: number) {
  const [recent, setRecent] = useState<Recent[]>([]);
  const [usage, setUsage] = useState<UsageMap>({});

  useEffect(() => {
    const sync = () => {
      setRecent(read(portal));
      setUsage(readUsage(portal));
    };
    sync();
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (!detail || detail === portal) sync();
    };
    window.addEventListener(CHANGE_EVENT, onUpdated);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onUpdated);
      window.removeEventListener("storage", sync);
    };
  }, [portal]);

  const topActions = useMemo(() => {
    const listed = new Set(actions.map((a) => basePath(a.href)));
    const extras: QuickAction[] = Object.entries(usage)
      .filter(([p, u]) => !listed.has(p) && !LANDING.test(p) && u?.promoted && p.startsWith(`/${portal}/`))
      .map(([p, u]) => ({ label: u.label || labelOf(p), mark: "→", href: p }));
    const taken = new Set<string>();
    const ranked = [...actions, ...extras].map((a, i) => {
      const p = basePath(a.href);
      // two actions on the same page (different tabs): only the first moves up
      const at = taken.has(p) ? 0 : usage[p]?.promoted ?? 0;
      taken.add(p);
      return { a, i, at };
    });
    ranked.sort((x, y) => {
      return y.at - x.at || x.i - y.i;
    });
    return ranked.slice(0, limit).map((r) => r.a);
  }, [actions, usage, portal, limit]);

  return { topActions, recent };
}

const ActionTile = ({ qa, onClick, boxed = false }: { qa: QuickAction; onClick: () => void; boxed?: boolean }) => {
  const { Icon, bg, color } = iconForRoute(qa.href, qa.label);
  return (
    <Link href={qa.href} onClick={onClick} className={`flex flex-col items-center gap-1.5 rounded-xl text-center transition ${boxed ? "border border-slate-100 p-3 hover:border-[#41afda] hover:bg-[#f3f9fd]" : "p-2 hover:bg-slate-50"}`}>
      <span className="grid size-10 place-items-center rounded-xl" style={{ background: bg }}><Icon className="size-5" style={{ color }} aria-hidden="true" /></span>
      <span className={boxed ? "text-xs font-medium text-slate-800" : "text-[10.5px] font-medium leading-tight text-slate-700"}>{qa.label}</span>
    </Link>
  );
};

/** The top bar icon that opens Quick Actions and Recent pages. Give it only the actions the school's plan includes. */
export function QuickActionsButton({ portal, actions }: { portal: string; actions: QuickAction[] }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { topActions, recent } = useQuickActions(portal, actions, 8);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <>
      <div ref={ref} className="sm:relative print:hidden">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Quick Actions"
          aria-expanded={open}
          aria-haspopup="dialog"
          title="Quick Actions"
          className={[
            "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 text-xs font-bold text-amber-900 shadow-sm transition md:px-4",
            open ? "border-amber-500 bg-amber-200" : "border-amber-300 bg-amber-100 hover:border-amber-400 hover:bg-amber-200",
          ].join(" ")}
        >
          <Zap className="size-4 fill-amber-400 text-amber-600" aria-hidden="true" />
          <span className="hidden md:inline">Quick Actions</span>
        </button>

        {open && (
          <div role="dialog" aria-label="Quick Actions" className="absolute inset-x-3 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:left-auto sm:right-0 sm:w-[370px]">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h3 className="text-sm font-bold text-slate-900">Quick Actions</h3>
              <button type="button" onClick={() => { setOpen(false); setShowAll(true); }} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#41afda] hover:text-[#026f9b]">View All →</button>
            </div>
            <div className="grid grid-cols-4 gap-2 p-3">
              {topActions.map((qa) => <ActionTile key={qa.label} qa={qa} onClick={() => setOpen(false)} />)}
            </div>
            <div className="border-t border-slate-100 px-4 py-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Recent pages</p>
              {recent.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {recent.map((r) => {
                    const { Icon, bg, color } = iconForRoute(r.href, r.label);
                    return (
                      <Link key={r.href} href={r.href} onClick={() => setOpen(false)} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:border-[#41afda] hover:bg-[#f3f9fd]">
                        <span className="grid size-4 place-items-center rounded-full" style={{ background: bg }}><Icon className="size-2.5" style={{ color }} aria-hidden="true" /></span>
                        {r.label}
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Pages you open will show here.</p>
              )}
            </div>
          </div>
        )}
      </div>

      <Modal open={showAll} title="All Quick Actions" onClose={() => setShowAll(false)}>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {actions.map((qa) => <ActionTile key={qa.label} qa={qa} boxed onClick={() => setShowAll(false)} />)}
        </div>
      </Modal>
    </>
  );
}
