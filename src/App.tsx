import { useState, useRef, useEffect, useCallback, useMemo, type ReactNode } from "react";
import { FetyLogo } from "./FetyLogo";
import { useFetyData } from "./hooks/useFetyData";
import { calendarNotePreview, hasCalendarNote, noteForCalendarDay } from "./lib/calendarNotes";
import { actualCashBalance } from "./lib/affordability";
import {
  buildCalendarMap,
  chartBalanceOnDate,
  computeSummary,
  dateToISOLocal,
  endingBalanceOnDate,
  endingBalancesBetweenISOsForAccounts,
  formatBalanceChartAxisDate,
  formatNavDate,
  ledgerCashFlowsSeriesByDayForAccounts,
  ledgerCashFlowsSeriesByMonthForAccounts,
  transactionsForBalanceChartCashFlow,
  formatTransactionGroupDate,
  monthsSpending,
  categorySpendSharesForPeriod,
  todayISO,
  type BalanceChartPoint,
  type BalanceChartRange,
  type CategorySpendPeriod,
  type SpendTrendMonths,
} from "./lib/fetyCalculations";
import BalanceChartAccountFilter from "./components/BalanceChartAccountFilter";
import {
  UNLINKED_FUNDS_CHART_ID,
  UNLINKED_FUNDS_CHART_LABEL,
  allCashSelectionIds,
} from "./lib/balanceChartAccounts";
import { dateFormatStyleFromProfile, formatProfileCurrency } from "./lib/displayPreferences";
import {
  accountBalanceProjectedThrough,
  accountBalanceWithTransactions,
  formatAccountBalanceDisplay,
  formatTransactionDetailLine,
  goalSavedTotal,
  isDebtAccount,
  unlinkedGlobalNetThrough,
} from "./lib/ledger";
import { flowForTransactionType, getTransactionTypes, isTransferTransactionType } from "./lib/transactionTypes";
import {
  calendarEndingBalanceBg,
  calendarEndingBalanceBgStrong,
  calBalanceColor,
  calDayBalanceColor,
  calFigureColor,
  calSignedColor,
} from "./lib/calendarUi";
import { CalendarPeriodMenu } from "./components/CalendarPeriodMenu";
import CalendarNoteIcon from "./components/CalendarNoteIcon";
import CalendarAccountsBreakdown from "./components/CalendarAccountsBreakdown";
import DayNotesPanel from "./components/DayNotesPanel";
import { notesForCalendarDay } from "./lib/calendarNotes";
import CurrencyInput, { amountToEditString } from "./components/CurrencyInput";
import EditTransactionModal from "./components/EditTransactionModal";
import TransactionListTile from "./components/TransactionListTile";
import { compareTransactionListDateISO } from "./lib/transactionListFilters";
import { transactionLedgerDateISO } from "./lib/transactionPosting";
import TransactionAccountFields from "./components/TransactionAccountFields";
import TransactionCategorySelect from "./components/TransactionCategorySelect";
import { toggleWidgetOnDashboard, WIDGET_SIZE_SECTIONS } from "./lib/widgetLayout";
import { useIsNarrow } from "./hooks/useIsNarrow";
import TransactionDateRangeFilter from "./components/TransactionDateRangeFilter";
import BalanceChartModeToggle, { type BalanceChartMode } from "./components/BalanceChartModeToggle";
import WidgetPeriodFilter from "./components/WidgetPeriodFilter";
import type { BudgetCategory, CalDay, CalendarMap, FetyStore, FetyTransactionType, FinanceSummary, Transaction, TransactionType } from "./types/fety";
import {
  BudgetManageView,
  TransactionsManageView,
  GoalsManageView,
  ProfileSettingsView,
  NetWorthManageView,
} from "./views/ManageViews";
import { OnboardingView } from "./views/OnboardingView";
import SplashView, { type SplashPage } from "./views/SplashView";
import {
  GetStartedOnboardingModal,
  type GetStartedModalScreen,
} from "./views/brandedSplash/BrandedSplashGeneral";
import SyncCodeConnect from "./components/SyncCodeConnect";
import SplashEtsyPanel from "./components/SplashEtsyPanel";
import { isLicenseGateEnabled } from "./lib/etsyLicense";
import { syncSetupHelpMessage } from "./lib/cloud/supabaseEnv";
import UndoToast from "./components/UndoToast";
import { analyzeStore, buildPersonalizedTour, pageForAction } from "./lib/financialAnalysis";
import { assessFinancialNeeds, isWidgetRecommended, recommendationForWidget } from "./lib/needsAssessment";
import {
  getWidgetDefinition,
} from "./lib/widgetCatalog";
import { IncomeAllocationChart } from "./views/InsightsBriefing";
import HomeView from "./views/HomeView";
import MobileApp from "./mobile/MobileApp";
import { isSupabaseClientConfigured } from "./lib/cloud/supabaseEnv";
import { consumeSyncCodeFromUrl } from "./lib/deviceSync/syncCodeInvite";
import type { SyncCodeConnectResult } from "./components/SyncCodeConnect";
import AppUpdateBanner from "./components/AppUpdateBanner";
import { useCloudAuth } from "./context/CloudAuthProvider";
import { useCloudStoreSync } from "./hooks/useCloudStoreSync";
import type { FetyActionTarget, FinancialAnalysis } from "./types/analysis";
import type { FinancialAssessment } from "./types/widgets";
import {
  AreaChart, Area, BarChart, Bar, Line, ComposedChart,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
  PieChart, Pie, Cell,
} from "recharts";
import { nextBillOccurrenceOnOrAfter } from "./lib/billScheduling";
import type { CalView } from "./lib/calendarView";

// ─── Types ─────────────────────────────────────────────────────────────────────
type Page = "dashboard" | "budget" | "spending" | "goals" | "profile" | "networth";
type ViewMode = "cards" | "list";

type CalendarDayOpenRequest = { dateISO: string };

const CAL_KEY = (d: Date) => dateToISOLocal(d);

function clock(): string {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

const compactUsd = (n: number) => {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  if (abs >= 10000) return `${sign}$${(abs / 1000).toFixed(0)}k`;
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
  return (
    sign +
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(abs)
  );
};

function dayActivityTotals(data: CalDay) {
  let income = 0;
  let bills = 0;
  let expenses = 0;
  for (const item of data.items) {
    const amt = Math.abs(item.amount);
    if (item.type === "income" || item.type === "paycheck") income += amt;
    else if (item.type === "bill") bills += amt;
    else if (item.type === "expense") expenses += amt;
  }
  return { income, bills, expenses };
}

function CalDayNotePreview({
  notes,
  dateISO,
  selected,
}: {
  notes: FetyStore["calendarNotes"];
  dateISO: string;
  selected?: boolean;
}) {
  const preview = calendarNotePreview(notes, dateISO, 32);
  if (!preview) return null;
  return (
    <p
      className="fety-cal-day-note-preview"
      style={selected ? { color: "rgba(255,255,255,0.75)" } : undefined}
      title={noteForCalendarDay(notes, dateISO)?.text}
    >
      {preview}
    </p>
  );
}

function DayInsightsSection({ day, store }: { day: CalDay | null; store: FetyStore }) {
  if (!day) {
    return (
      <div className="fety-cal-day-insights fety-cal-day-insights--empty">
        <p className="fety-label">Day insights</p>
        <p>Pick a day to see how money moved, where each account stood, and how that day rolls up to net worth.</p>
      </div>
    );
  }

  return (
    <div className="fety-cal-day-insights">
      <div className="fety-cal-day-insights-head">
        <p className="fety-label">Day insights</p>
        <h3>{day.date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</h3>
        <p className="fety-cal-day-insights-lede">
          Starting and ending balances include scheduled transactions. Open <strong>Accounts &amp; net worth</strong>{" "}
          below to see how cash is split across each account.
        </p>
      </div>
      <div className="fety-cal-day-insights-stats">
        {[
          { label: "Starting", value: usd(day.startBal), color: calDayBalanceColor(day.startBal, day.endBal) },
          { label: "Income", value: day.income > 0 ? `+${usd(day.income)}` : "—", color: calFigureColor(day.income, day.endBal) },
          { label: "Expenses", value: day.expenses < 0 ? usd(day.expenses) : "—", color: calFigureColor(day.expenses, day.endBal) },
          { label: "Ending", value: usd(day.endBal), color: calDayBalanceColor(day.endBal, day.endBal) },
        ].map((row) => (
          <div key={row.label}>
            <p>{row.label}</p>
            <strong style={{ color: row.color }}>{row.value}</strong>
          </div>
        ))}
      </div>
      <DayActivityCopy data={day} money={usd} />
      <CalendarAccountsBreakdown store={store} dateISO={CAL_KEY(day.date)} compact />
    </div>
  );
}

function DayActivityCopy({
  data,
  money,
  selected,
}: {
  data: CalDay;
  money: (n: number) => string;
  selected?: boolean;
}) {
  const { income, bills, expenses } = dayActivityTotals(data);
  if (income <= 0 && bills <= 0 && expenses <= 0) return null;
  return (
    <div className="fety-cal-day-activity" style={{ color: selected ? "rgba(255,255,255,0.82)" : "var(--ink-2)" }}>
      {income > 0 ? <p>Income {money(income)}</p> : null}
      {bills > 0 ? <p>Bills due {money(bills)}</p> : null}
      {expenses > 0 ? <p>Expenses {money(expenses)}</p> : null}
    </div>
  );
}

// ─── Static demo chart data (dashboard widgets) ───────────────────────────────
const cashFlow = [
  { d: "Mon", bal: 1820 }, { d: "Tue", bal: 2170 }, { d: "Wed", bal: 1950 },
  { d: "Thu", bal: 3960 }, { d: "Fri", bal: 3410 }, { d: "Sat", bal: 2680 }, { d: "Sun", bal: 2612 },
];
const monthlySpend = [
  { m: "Apr", v: 3200 }, { m: "May", v: 3800 }, { m: "Jun", v: 3100 },
  { m: "Jul", v: 4200 }, { m: "Aug", v: 3650 }, { m: "Sep", v: 1972 },
];
const donutData = [
  { name: "Housing", value: 44 }, { name: "Food",     value: 14 },
  { name: "Personal", value: 20 }, { name: "Shopping", value:  9 }, { name: "Other", value: 13 },
];
const DONUT_COLORS = ["#111111", "#6B6B6B", "#B8A6FF", "#E4FF3F", "#EDEDED"];

const budgetCategories = [
  { name: "Housing",        icon: "🏠", budget: 2000, spent: 2000, color: "var(--ink)" },
  { name: "Groceries",      icon: "🛒", budget:  500, spent:  320, color: "var(--ink)" },
  { name: "Dining Out",     icon: "🍽️", budget:  200, spent:  148, color: "var(--ink)" },
  { name: "Transportation", icon: "🚗", budget:  250, spent:  180, color: "var(--ink)" },
  { name: "Shopping",       icon: "🛍️", budget:  400, spent:  425, color: "var(--trouble-dk)" },
  { name: "Entertainment",  icon: "🎬", budget:  150, spent:   98, color: "var(--ink)" },
  { name: "Personal",       icon: "💆", budget: 1100, spent:  952, color: "var(--ink)" },
];

const INIT_TRANSACTIONS = [
  { date: "Today",     desc: "Whole Foods Market",  category: "Groceries",      amount:  -52.40, type: "expense"  as const, icon: "🛒" },
  { date: "Today",     desc: "Freelance Invoice",   category: "Other",          amount:  350.00, type: "deposit"  as const, icon: "💼" },
  { date: "Yesterday", desc: "Electric Bill",       category: "Electric",       amount: -142.00, type: "expense"  as const, icon: "⚡" },
  { date: "Yesterday", desc: "Amazon",              category: "Shopping",       amount:  -89.99, type: "expense"  as const, icon: "📦" },
  { date: "Sep 1",     desc: "Employer Paycheck",   category: "Other",          amount: 2800.00, type: "deposit"  as const, icon: "💵" },
  { date: "Sep 1",     desc: "Gas Station",         category: "Transportation", amount:  -48.00, type: "expense"  as const, icon: "⛽" },
  { date: "Aug 30",    desc: "Trader Joe's",        category: "Groceries",      amount:  -87.32, type: "expense"  as const, icon: "🛒" },
  { date: "Aug 30",    desc: "Savings Transfer",    category: "Savings",        amount: -200.00, type: "transfer" as const, icon: "🏦" },
];

const goals = [
  { name: "Emergency Fund", icon: "🛡️", target:  5000, saved: 3250, color: "var(--later)", date: "Dec 2026", monthly: 250 },
  { name: "Vacation",       icon: "✈️", target:  2500, saved: 1200, color: "var(--later)", date: "Jun 2026", monthly: 200 },
  { name: "Debt Payoff",    icon: "💳", target: 10000, saved: 6750, color: "var(--later)", date: "Mar 2027", monthly: 400 },
  { name: "New Car",        icon: "🚗", target: 20000, saved: 4000, color: "var(--later)", date: "Jan 2028", monthly: 500 },
];

// ─── Helpers ───────────────────────────────────────────────────────────────────
const usd  = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
const usdF = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAYS_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

const NAV_ITEMS: { id: Page; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "budget", label: "Budget" },
  { id: "spending", label: "Transactions" },
  { id: "goals", label: "Goals" },
];

type LiveWidgetBundle = {
  store: FetyStore;
  summary: FinanceSummary;
  focusDateISO: string;
  updateTransaction: ReturnType<typeof useFetyData>["updateTransaction"];
  deleteTransaction: ReturnType<typeof useFetyData>["deleteTransaction"];
};
let liveWidgets: LiveWidgetBundle | null = null;
function widgetLive(): LiveWidgetBundle {
  if (!liveWidgets) {
    throw new Error("Dashboard widgets not initialized");
  }
  return liveWidgets;
}

function ExploreDemoBar({
  onGetStarted,
  onExitDemo,
  onGoHome,
}: {
  onGetStarted: () => void;
  onExitDemo: () => void;
  onGoHome: () => void;
}) {
  return (
    <div className="fety-demo-bar" role="status">
      <button type="button" className="fety-demo-bar-logo" aria-label="Fety home" onClick={onGoHome}>
        <FetyLogo inverted />
      </button>
      <p className="fety-demo-bar-text">
        <span className="fety-demo-bar-eyebrow">Demo</span>
        You&apos;re viewing the planner with sample data — explore freely.
      </p>
      <div className="fety-demo-bar-actions">
        <button type="button" className="fety-demo-bar-exit" onClick={onExitDemo}>
          Exit demo
        </button>
        <button type="button" className="fety-demo-bar-cta" onClick={onGetStarted}>
          Get started
        </button>
      </div>
    </div>
  );
}

function TopNav({
  page,
  setPage,
  navDate,
  profileInitial,
  onOpenProfile,
  onOpenNetWorth,
  showLogo = true,
  onLogoClick,
}: {
  page: Page;
  setPage: (p: Page) => void;
  navDate: string;
  profileInitial: string;
  onOpenProfile: () => void;
  onOpenNetWorth: () => void;
  showLogo?: boolean;
  onLogoClick?: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (profileWrapRef.current && !profileWrapRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [profileOpen]);

  const go = (p: Page) => {
    setPage(p);
    setMenuOpen(false);
    setProfileOpen(false);
  };

  const profileMenuActive = page === "profile" || page === "networth";

  return (
    <>
      <header className="fety-nav">
        {showLogo ? (
          onLogoClick ? (
            <button type="button" className="fety-nav-logo" aria-label="Fety home" onClick={onLogoClick}>
              <FetyLogo />
            </button>
          ) : (
            <FetyLogo />
          )
        ) : null}
        <div className="fety-nav-links">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => go(item.id)}
              className={`fety-nav-link${page === item.id ? " fety-nav-link-active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="fety-nav-actions">
          <span className="fety-nav-date">{navDate}</span>
          <div className="fety-nav-profile-wrap" ref={profileWrapRef}>
            <button
              type="button"
              title="Profile menu"
              aria-label="Profile menu"
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              onClick={() => setProfileOpen((o) => !o)}
              className={`fety-nav-profile${profileMenuActive ? " fety-nav-profile-active" : ""}`}
            >
              {profileInitial}
            </button>
            {profileOpen ? (
              <div className="fety-nav-profile-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className={`fety-nav-profile-menu-item${page === "profile" ? " fety-nav-profile-menu-item-active" : ""}`}
                  onClick={() => {
                    onOpenProfile();
                    setProfileOpen(false);
                  }}
                >
                  Profile Settings
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={`fety-nav-profile-menu-item${page === "networth" ? " fety-nav-profile-menu-item-active" : ""}`}
                  onClick={() => {
                    onOpenNetWorth();
                    setProfileOpen(false);
                  }}
                >
                  Net Worth
                </button>
              </div>
            ) : null}
          </div>
        </div>
        <div className="fety-nav-menu-wrap">
          <button
            type="button"
            className="fety-nav-hamburger"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? (
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
                <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
                <path d="M2.5 5h13M2.5 9h13M2.5 13h13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            )}
          </button>
          {menuOpen ? (
            <>
              <button type="button" className="fety-nav-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
              <nav className="fety-nav-drawer" aria-label="Main menu" role="menu">
                <p className="fety-nav-drawer-date">{navDate}</p>
                {NAV_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    className={`fety-nav-drawer-link${page === item.id ? " fety-nav-drawer-link-active" : ""}`}
                    onClick={() => go(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
                <div className="fety-nav-drawer-divider" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className={`fety-nav-drawer-link${page === "profile" ? " fety-nav-drawer-link-active" : ""}`}
                  onClick={() => {
                    onOpenProfile();
                    setMenuOpen(false);
                  }}
                >
                  Profile Settings
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={`fety-nav-drawer-link${page === "networth" ? " fety-nav-drawer-link-active" : ""}`}
                  onClick={() => {
                    onOpenNetWorth();
                    setMenuOpen(false);
                  }}
                >
                  Net Worth
                </button>
              </nav>
            </>
          ) : null}
        </div>
      </header>
    </>
  );
}

// ─── Widget System ─────────────────────────────────────────────────────────────
interface WidgetDef {
  id: string;
  label: string;
  color: string;
  size: "small" | "half" | "full";
  render: () => React.ReactNode;
  preview: () => React.ReactNode;
}

// Helper: small stat card preview (used in picker panel)
const statPreview = (dot: string, label: string, value: string, sub?: string): React.ReactNode => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "var(--bg)", borderRadius: 10, border: "1px solid var(--border)" }}>
    <div style={{ width: 9, height: 9, borderRadius: "var(--radius-marker)", background: dot, flexShrink: 0 }} />
    <div style={{ flex: 1, minWidth: 0 }}>
      <p style={{ fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 2 }}>{label}</p>
      <p style={{ fontSize: 16, fontWeight: 400, color: "var(--ink)", letterSpacing: "-0.5px", fontFamily: "var(--font-sans)", lineHeight: 1 }}>{value}</p>
      {sub && <p style={{ fontSize: 9, color: "var(--ink-3)", marginTop: 2 }}>{sub}</p>}
    </div>
  </div>
);

const BALANCE_RANGE_OPTIONS = [
  { id: "7d" as const, label: "7D" },
  { id: "14d" as const, label: "14D" },
  { id: "30d" as const, label: "30D" },
  { id: "month" as const, label: "MTD" },
];

const SPEND_TREND_OPTIONS = [
  { id: "3" as const, label: "3M" },
  { id: "6" as const, label: "6M" },
  { id: "12" as const, label: "12M" },
];

const CATEGORY_PERIOD_OPTIONS = [
  { id: "week" as const, label: "Week" },
  { id: "month" as const, label: "Month" },
  { id: "30d" as const, label: "30D" },
  { id: "90d" as const, label: "90D" },
];

function ScrollableChart({
  pointCount,
  height,
  minPointWidth = 36,
  contentKey,
  children,
}: {
  pointCount: number;
  height: number;
  minPointWidth?: number;
  contentKey?: string;
  children: (width: number) => React.ReactNode;
}) {
  const narrow = useIsNarrow();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const minWidth = Math.max(
    pointCount * (narrow ? Math.max(minPointWidth, 40) : minPointWidth),
    narrow ? 280 : 240,
  );

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const update = () => setAvailableWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fill the widget on desktop; keep a point-based floor so dense ranges can still scroll on mobile.
  const chartWidth = Math.max(availableWidth, minWidth);
  return (
    <div className="fety-chart-scroll" ref={scrollerRef}>
      <div
        key={contentKey}
        className="fety-chart-scroll-inner"
        style={{ width: chartWidth, minWidth, height }}
      >
        {children(chartWidth)}
      </div>
    </div>
  );
}

function isZeroBalanceChartValue(bal: number): boolean {
  return Math.abs(bal) < 0.005;
}

function BalanceChartXTick({
  x = 0,
  y = 0,
  payload,
  index = 0,
  total,
  fontSize,
}: {
  x?: number;
  y?: number;
  payload?: { value?: string };
  index?: number;
  total: number;
  fontSize: number;
}) {
  const label = payload?.value ?? "";
  const last = Math.max(0, total - 1);
  const textAnchor = index === 0 ? "start" : index === last ? "end" : "middle";
  return (
    <text
      x={x}
      y={y}
      dy={14}
      textAnchor={textAnchor}
      fontSize={fontSize}
      fill="var(--ink-3)"
      fontFamily="var(--font-sans)"
    >
      {label}
    </text>
  );
}

function enrichBalanceChartSeries(points: BalanceChartPoint[]) {
  return points.map((p, i) => {
    const next = points[i + 1]?.bal;
    const prev = points[i - 1]?.bal;
    const zero = isZeroBalanceChartValue(p.bal);
    const positive = p.bal > 0.005;
    const negative = p.bal < -0.005;
    const bridgePositive =
      zero && ((next != null && next > 0.005) || (prev != null && prev > 0.005));
    const bridgeNegative =
      zero && ((next != null && next < -0.005) || (prev != null && prev < -0.005));

    return {
      ...p,
      balPositive: positive ? p.bal : bridgePositive ? 0 : null,
      balZero: zero ? p.bal : null,
      balNegative: negative ? p.bal : bridgeNegative ? 0 : null,
      balFillAbove: p.bal > 0.005 ? p.bal : 0,
      balFillBelow: p.bal < -0.005 ? p.bal : 0,
    };
  });
}

function balanceChartYExtent(points: BalanceChartPoint[]): { min: number; max: number } {
  let min = 0;
  let max = 0;
  for (const p of points) {
    if (p.bal < min) min = p.bal;
    if (p.bal > max) max = p.bal;
  }
  return { min, max };
}

function balanceChartYDomain(points: BalanceChartPoint[]): [number, number] {
  const { min, max } = balanceChartYExtent(points);
  const span = max - min || Math.max(Math.abs(max), Math.abs(min), 500);
  const pad = span * 0.06;
  return [min - pad, max + pad];
}

function formatBalanceYAxisTick(v: number, extent: { min: number; max: number }): string {
  const mag = Math.max(Math.abs(extent.min), Math.abs(extent.max), 1);
  if (mag < 1000) {
    return `$${Math.round(v)}`;
  }
  if (mag < 10000) {
    const k = v / 1000;
    return Math.abs(k) >= 10 ? `$${Math.round(k)}k` : `$${k.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return `$${Math.round(v / 1000)}k`;
}

function dayBeforeISO(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return dateToISOLocal(d);
}

const BALANCE_CHART_MAX_DAYS = 30;

function balanceAmountColor(bal: number): string {
  if (bal < -0.005) return "var(--trouble-dk)";
  if (bal > 0.005) return "var(--clear-dk)";
  return "var(--amber-dk)";
}

function clampRangeToMaxDays(startISO: string, endISO: string, maxDays: number): { start: string; end: string } {
  const next = coalesceBalanceRangeISO(startISO, endISO);
  const lo = new Date(`${next.start}T12:00:00`);
  const hi = new Date(`${next.end}T12:00:00`);
  const span = Math.floor((hi.getTime() - lo.getTime()) / 86400000) + 1;
  if (span <= maxDays) return next;
  const capped = new Date(lo);
  capped.setDate(capped.getDate() + maxDays - 1);
  return { start: next.start, end: dateToISOLocal(capped) };
}

function BalanceChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: { dateLabel?: string; bal?: number; startBal?: number } }>;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="fety-balance-chart-tooltip">
      <p className="fety-balance-chart-tooltip-date">{row.dateLabel}</p>
      <p className="fety-balance-chart-tooltip-line">
        Start balance{" "}
        <span style={{ color: balanceAmountColor(row.startBal ?? 0) }}>{usdF(row.startBal ?? 0)}</span>
      </p>
      <p className="fety-balance-chart-tooltip-line">
        End balance <span style={{ color: balanceAmountColor(row.bal ?? 0) }}>{usdF(row.bal ?? 0)}</span>
      </p>
    </div>
  );
}

function defaultBalanceChartRange(): { start: string; end: string } {
  const end = todayISO();
  const endDate = new Date(`${end}T12:00:00`);
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - 6);
  return { start: dateToISOLocal(startDate), end };
}

function coalesceBalanceRangeISO(startISO: string, endISO: string): { start: string; end: string } {
  const fb = todayISO();
  const start = startISO || endISO || fb;
  const end = endISO || startISO || fb;
  return end >= start ? { start, end } : { start: end, end: start };
}

const CASHFLOW_IN_BAR = "color-mix(in srgb, var(--clear) 70%, white)";
const CASHFLOW_OUT_BAR = "color-mix(in srgb, var(--trouble) 65%, white)";

function BalanceChartWidget({
  store: storeProp,
  summary: summaryProp,
  chartMode: chartModeProp,
  onChartModeChange,
  headVariant = "default",
  hideModeToggle = false,
  insightPanelHead = false,
  insightPanelLede,
  onUpdateTransaction: onUpdateTransactionProp,
  onDeleteTransaction: onDeleteTransactionProp,
}: {
  store?: FetyStore;
  summary?: FinanceSummary;
  chartMode?: BalanceChartMode;
  onChartModeChange?: (mode: BalanceChartMode) => void;
  headVariant?: "default" | "insight-tile";
  hideModeToggle?: boolean;
  /** Desktop Insights → Accounts tab: align toolbar controls, hide Accounts field label. */
  insightPanelHead?: boolean;
  /** One-line intro on the same row as chart filters (desktop insights). */
  insightPanelLede?: string;
  onUpdateTransaction?: ReturnType<typeof useFetyData>["updateTransaction"];
  onDeleteTransaction?: ReturnType<typeof useFetyData>["deleteTransaction"];
} = {}) {
  const liveBundle = storeProp && summaryProp ? null : widgetLive();
  const store = storeProp ?? liveBundle!.store;
  const s = summaryProp ?? liveBundle!.summary;
  const onUpdateTransaction = onUpdateTransactionProp ?? liveBundle?.updateTransaction;
  const onDeleteTransaction = onDeleteTransactionProp ?? liveBundle?.deleteTransaction;
  const [chartStartISO, setChartStartISO] = useState(() => defaultBalanceChartRange().start);
  const [chartEndISO, setChartEndISO] = useState(() => defaultBalanceChartRange().end);
  const [chartModeInternal, setChartModeInternal] = useState<BalanceChartMode>("balance");
  const chartMode = chartModeProp ?? chartModeInternal;
  const setChartMode = useCallback(
    (mode: BalanceChartMode) => {
      if (chartModeProp === undefined) setChartModeInternal(mode);
      onChartModeChange?.(mode);
    },
    [chartModeProp, onChartModeChange],
  );
  const chartRange = useMemo(
    () => coalesceBalanceRangeISO(chartStartISO, chartEndISO),
    [chartStartISO, chartEndISO],
  );
  const chartDateFormat = dateFormatStyleFromProfile(store.profile);
  const formatMoney = useCallback(
    (amount: number) => formatProfileCurrency(amount, store.profile),
    [store.profile],
  );
  const [cashFlowEditOpen, setCashFlowEditOpen] = useState(false);
  const [cashFlowEditingTxn, setCashFlowEditingTxn] = useState<Transaction | null>(null);

  const userClearedAllAccountsRef = useRef(false);
  const [selectedAccountIds, setSelectedAccountIds] = useState<Set<string>>(
    () => new Set(allCashSelectionIds(store.accounts.map((a) => a.id))),
  );
  const selectedAccountIdList = useMemo(
    () => [...selectedAccountIds],
    [selectedAccountIds],
  );

  const onAccountSelectionChange = useCallback((ids: Set<string>) => {
    const hasRealAccount = [...ids].some((id) => id !== UNLINKED_FUNDS_CHART_ID);
    userClearedAllAccountsRef.current = ids.size === 0 || !hasRealAccount;
    setSelectedAccountIds(ids);
  }, []);

  useEffect(() => {
    const validIds = store.accounts.map((a) => a.id);
    const valid = new Set(validIds);
    setSelectedAccountIds((prev) => {
      const kept = new Set(
        [...prev].filter((id) => valid.has(id) || id === UNLINKED_FUNDS_CHART_ID),
      );
      const realKeptCount = [...kept].filter((id) => id !== UNLINKED_FUNDS_CHART_ID).length;
      if (kept.size === 0 && validIds.length > 0 && !userClearedAllAccountsRef.current) {
        return new Set(allCashSelectionIds(validIds));
      }
      if (realKeptCount === 0 && kept.has(UNLINKED_FUNDS_CHART_ID)) {
        return kept;
      }
      if (
        validIds.length > 0 &&
        prev.size > 0 &&
        kept.size === prev.size &&
        realKeptCount > 0 &&
        realKeptCount < validIds.length
      ) {
        return new Set(allCashSelectionIds(validIds));
      }
      if (realKeptCount === prev.size && realKeptCount === validIds.length) return prev;
      return kept;
    });
  }, [store.accounts]);

  const weekData = useMemo(
    () =>
      endingBalancesBetweenISOsForAccounts(store, chartRange.start, chartRange.end, selectedAccountIdList),
    [store, chartRange.start, chartRange.end, selectedAccountIdList],
  );
  const chartData = useMemo(() => {
    const openingBal = (iso: string) => chartBalanceOnDate(store, iso, selectedAccountIdList);
    return enrichBalanceChartSeries(weekData).map((p, i) => ({
      ...p,
      d: formatBalanceChartAxisDate(p.dateISO, chartDateFormat),
      startBal: i > 0 ? weekData[i - 1]!.bal : openingBal(dayBeforeISO(p.dateISO)),
    }));
  }, [weekData, store, chartDateFormat, selectedAccountIdList]);
  const windowEndISO = weekData[weekData.length - 1]?.dateISO ?? chartRange.end;
  const endBal =
    weekData[weekData.length - 1]?.bal ??
    chartBalanceOnDate(store, windowEndISO, selectedAccountIdList);
  const endColor = balanceAmountColor(endBal);
  const balanceChartHeight = 160;
  const balanceTickFontSize = weekData.length <= 7 ? 9 : weekData.length <= 14 ? 8 : 7;
  const balanceYExtent = useMemo(() => balanceChartYExtent(weekData), [weekData]);
  const balanceYDomain = useMemo(() => balanceChartYDomain(weekData), [weekData]);
  const chartEndingBalance = useCallback(
    (dateISO: string) => endingBalanceOnDate(store, dateISO),
    [store],
  );
  const breakdownThroughISO = windowEndISO;
  const includeUnlinkedInChart = selectedAccountIds.has(UNLINKED_FUNDS_CHART_ID);
  const accountBreakdown = useMemo(() => {
    const rows = store.accounts
      .filter((a) => selectedAccountIds.has(a.id))
      .map((a) => ({
        account: a,
        balance: accountBalanceProjectedThrough(store, a.id, breakdownThroughISO),
      }));
    if (includeUnlinkedInChart) {
      const unlinkedBal = unlinkedGlobalNetThrough(store, breakdownThroughISO, false);
      rows.push({
        account: {
          id: UNLINKED_FUNDS_CHART_ID,
          name: UNLINKED_FUNDS_CHART_LABEL,
          icon: "◎",
          type: "checking",
          balance: unlinkedBal,
        },
        balance: unlinkedBal,
      });
    }
    return rows;
  }, [store, breakdownThroughISO, selectedAccountIds, includeUnlinkedInChart]);
  const breakdownTotal = useMemo(
    () => chartBalanceOnDate(store, breakdownThroughISO, selectedAccountIdList),
    [store, breakdownThroughISO, selectedAccountIdList],
  );
  const cashFlowSeries = useMemo(
    () =>
      ledgerCashFlowsSeriesByDayForAccounts(store, chartRange.start, chartRange.end, selectedAccountIdList),
    [store, chartRange.start, chartRange.end, selectedAccountIdList],
  );
  const cashFlowMonthly = useMemo(
    () =>
      ledgerCashFlowsSeriesByMonthForAccounts(store, chartRange.start, chartRange.end, selectedAccountIdList),
    [store, chartRange.start, chartRange.end, selectedAccountIdList],
  );
  const chartRangeDayCount = useMemo(() => {
    const lo = new Date(`${chartRange.start}T12:00:00`);
    const hi = new Date(`${chartRange.end}T12:00:00`);
    return Math.floor((hi.getTime() - lo.getTime()) / 86400000) + 1;
  }, [chartRange.start, chartRange.end]);
  const cashFlowUseMonthly = chartRangeDayCount > 62;
  const cashFlowChartData = useMemo(() => {
    if (cashFlowUseMonthly) {
      return cashFlowMonthly.map((p) => ({
        ...p,
        d: formatBalanceChartAxisDate(`${p.monthKey}-01`, chartDateFormat),
        outflowNeg: -p.outflow,
      }));
    }
    return cashFlowSeries.map((p) => ({
      ...p,
      d: formatBalanceChartAxisDate(p.dateISO, chartDateFormat),
      outflowNeg: -p.outflow,
    }));
  }, [cashFlowUseMonthly, cashFlowMonthly, cashFlowSeries, chartDateFormat]);
  const cashFlowBarSize = useMemo(() => {
    const n = cashFlowChartData.length;
    if (n <= 7) return 24;
    if (n <= 14) return 20;
    return 16;
  }, [cashFlowChartData.length]);
  const cashFlowYDomain = useMemo((): [number, number] => {
    let peak = 0;
    for (const p of cashFlowChartData) {
      peak = Math.max(peak, p.inflow, p.outflow);
    }
    const pad = peak > 0 ? peak * 0.12 : 100;
    return [-peak - pad, peak + pad];
  }, [cashFlowChartData]);
  const cashFlowTotals = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const p of cashFlowSeries) {
      inflow += p.inflow;
      outflow += p.outflow;
    }
    return { inflow, outflow, net: inflow - outflow };
  }, [cashFlowSeries]);

  const cashFlowTransactions = useMemo(
    () =>
      transactionsForBalanceChartCashFlow(
        store,
        chartRange.start,
        chartRange.end,
        selectedAccountIdList,
      ),
    [store, chartRange.start, chartRange.end, selectedAccountIdList],
  );
  const cashFlowTransactionGroups = useMemo(() => {
    const today = todayISO();
    const byDate = new Map<string, typeof cashFlowTransactions>();
    for (const t of cashFlowTransactions) {
      const key = transactionLedgerDateISO(t);
      const list = byDate.get(key);
      if (list) list.push(t);
      else byDate.set(key, [t]);
    }
    return [...byDate.entries()].sort(([a], [b]) => compareTransactionListDateISO(a, b, today));
  }, [cashFlowTransactions]);

  const showModeToggle = !hideModeToggle && headVariant !== "insight-tile";
  const tileHead = headVariant === "insight-tile";

  const accountFilter = (
    <BalanceChartAccountFilter
      accounts={store.accounts}
      selectedIds={selectedAccountIds}
      onChange={onAccountSelectionChange}
      compact={tileHead}
      showFieldLabel={!insightPanelHead && !tileHead}
    />
  );

  const dateFilter = (
    <TransactionDateRangeFilter
      rangeStartISO={chartStartISO}
      rangeEndISO={chartEndISO}
      onRangeChange={(start, end) => {
        const next = clampRangeToMaxDays(start, end, BALANCE_CHART_MAX_DAYS);
        setChartStartISO(next.start);
        setChartEndISO(next.end);
      }}
      endingBalanceForDate={chartEndingBalance}
      appearance="widget"
      fieldLabel="Dates"
      showClearAll={false}
      maxRangeDays={BALANCE_CHART_MAX_DAYS}
      menuClassName="fety-balance-chart-date-menu"
      showToday={tileHead}
      panelLayout={tileHead ? "bottom-sheet" : "dropdown"}
    />
  );

  const amountEl = (
    <p
      className="fety-balance-chart-amount"
      style={{ color: chartMode === "balance" ? endColor : cashFlowTotals.net >= 0 ? "var(--clear-dk)" : "var(--trouble-dk)" }}
      title={
        chartMode === "balance"
          ? `Ending balance on ${weekData[weekData.length - 1]?.dateLabel ?? chartEndISO}`
          : "Net cash flow for selected dates"
      }
    >
      {chartMode === "balance" ? formatMoney(endBal) : formatMoney(cashFlowTotals.net)}
    </p>
  );

  return (
    <div
      className={`fety-balance-chart-root${tileHead ? " fety-balance-chart-root--insight-tile" : ""}${
        insightPanelHead ? " fety-balance-chart-root--insight-panel" : ""
      }`}
    >
      {tileHead ? (
        <div className="fety-balance-chart-head fety-balance-chart-head--insight-tile">
          <div className="fety-balance-chart-tile-row fety-balance-chart-tile-row--top">
            {accountFilter}
            <BalanceChartModeToggle mode={chartMode} onModeChange={setChartMode} compact className="fety-balance-chart-tile-mode" />
          </div>
          <div className="fety-balance-chart-tile-row fety-balance-chart-tile-row--summary">
            <div className="fety-balance-chart-head-main">{amountEl}</div>
          </div>
        </div>
      ) : insightPanelHead && insightPanelLede ? (
        <div className="fety-balance-chart-head fety-balance-chart-head--with-lede">
          <div className="fety-home-insight-panel-head">
            <p className="fety-home-insight-lede">{insightPanelLede}</p>
            <div className="fety-widget-filters fety-balance-chart-head-filters">
              {dateFilter}
              {showModeToggle ? (
                <BalanceChartModeToggle mode={chartMode} onModeChange={setChartMode} className="fety-balance-chart-head-mode" />
              ) : null}
              {accountFilter}
            </div>
          </div>
          <div className="fety-balance-chart-head-main">{amountEl}</div>
        </div>
      ) : (
        <div className="fety-balance-chart-head">
          <div className="fety-balance-chart-head-main">{amountEl}</div>
          <div className="fety-widget-filters fety-balance-chart-head-filters">
            {dateFilter}
            {showModeToggle ? (
              <BalanceChartModeToggle mode={chartMode} onModeChange={setChartMode} className="fety-balance-chart-head-mode" />
            ) : null}
            {accountFilter}
          </div>
        </div>
      )}
      <div className="fety-balance-chart-graph">
        <ScrollableChart
          pointCount={chartMode === "balance" ? weekData.length : cashFlowChartData.length}
          height={balanceChartHeight}
          minPointWidth={
            (chartMode === "balance" ? weekData.length : cashFlowChartData.length) <= 7
              ? 44
              : (chartMode === "balance" ? weekData.length : cashFlowChartData.length) <= 14
                ? 36
                : 28
          }
        >
          {(chartWidth) =>
            chartMode === "balance" ? (
            <ResponsiveContainer width={chartWidth} height={balanceChartHeight}>
              <AreaChart
                data={chartData}
                margin={{ top: 4, right: 2, left: 0, bottom: 8 }}
              >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" vertical={false} />
              <XAxis
                dataKey="d"
                height={36}
                padding={{ left: 16, right: 16 }}
                tick={(props) => (
                  <BalanceChartXTick {...props} total={weekData.length} fontSize={balanceTickFontSize} />
                )}
                axisLine={false}
                tickLine={false}
                interval={0}
                minTickGap={0}
              />
              <YAxis
                domain={balanceYDomain}
                tick={{ fontSize: 9, fill: "var(--ink-3)", fontFamily: "var(--font-sans)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatBalanceYAxisTick(Number(v), balanceYExtent)}
                width={40}
              />
              <ReferenceLine y={0} stroke="var(--border)" strokeWidth={1} />
              <Tooltip
                content={(props) => <BalanceChartTooltip {...props} />}
                cursor={{ stroke: "var(--border-soft)", strokeWidth: 1, fill: "color-mix(in srgb, var(--ink) 5%, transparent)" }}
                wrapperStyle={{ outline: "none" }}
              />
              <Area
                type="monotone"
                dataKey="balFillAbove"
                stroke="none"
                fill="var(--clear)"
                fillOpacity={0.45}
                baseValue={0}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="balFillBelow"
                stroke="none"
                fill="var(--trouble)"
                fillOpacity={0.42}
                baseValue={0}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="balZero"
                stroke="var(--ink-3)"
                strokeWidth={2.5}
                dot={false}
                activeDot={false}
                connectNulls
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="balPositive"
                stroke="var(--clear-dk)"
                strokeWidth={2.5}
                dot={false}
                activeDot={false}
                connectNulls
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="balNegative"
                stroke="var(--trouble-dk)"
                strokeWidth={2.5}
                dot={false}
                activeDot={false}
                connectNulls
                isAnimationActive={false}
              />
              </AreaChart>
            </ResponsiveContainer>
            ) : (
            <ResponsiveContainer width={chartWidth} height={balanceChartHeight}>
              <ComposedChart
                data={cashFlowChartData}
                margin={{ top: 6, right: 2, left: 0, bottom: 8 }}
                barGap={-cashFlowBarSize}
                barCategoryGap={cashFlowChartData.length <= 7 ? "22%" : "14%"}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" vertical={false} />
                <XAxis
                  dataKey="d"
                  height={36}
                  padding={{ left: 8, right: 8 }}
                  tick={(props) => (
                    <BalanceChartXTick
                      {...props}
                      total={cashFlowChartData.length}
                      fontSize={balanceTickFontSize}
                    />
                  )}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  minTickGap={0}
                />
                <YAxis
                  domain={cashFlowYDomain}
                  tick={{ fontSize: 9, fill: "var(--ink-3)", fontFamily: "var(--font-sans)" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    formatBalanceYAxisTick(Number(v), { min: cashFlowYDomain[0], max: cashFlowYDomain[1] })
                  }
                  width={40}
                />
                <ReferenceLine y={0} stroke="var(--border)" strokeWidth={1} />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatMoney(Math.abs(Number(value))),
                    name === "outflowNeg" ? "Outflow" : name === "inflow" ? "Inflow" : "Net",
                  ]}
                  contentStyle={{ fontSize: 11, borderRadius: 9, border: "1px solid var(--border)" }}
                />
                <Bar dataKey="inflow" fill={CASHFLOW_IN_BAR} radius={[4, 4, 0, 0]} barSize={cashFlowBarSize} />
                <Bar dataKey="outflowNeg" fill={CASHFLOW_OUT_BAR} radius={[4, 4, 0, 0]} barSize={cashFlowBarSize} />
                <Line
                  type="monotone"
                  dataKey="net"
                  stroke="var(--ink)"
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
            )
          }
        </ScrollableChart>
      </div>
      {tileHead ? <div className="fety-balance-chart-tile-dates fety-balance-chart-tile-dates--below">{dateFilter}</div> : null}
      {!tileHead && chartMode === "cashflow" ? (
        <div className="fety-balance-chart-cashflow-txns">
          <p className="fety-balance-chart-cashflow-txns-title">Transactions in this period</p>
          <div className="fety-balance-chart-cashflow-txns-scroll">
            {cashFlowTransactionGroups.length === 0 ? (
              <p className="fety-balance-chart-cashflow-txns-empty">No transactions in this date range.</p>
            ) : (
              <div className="fety-balance-chart-cashflow-txns-card">
                {cashFlowTransactionGroups.map(([dateISO, txns], groupIndex) => (
                  <div key={dateISO}>
                    <div
                      className="fety-txn-date-header"
                      style={{
                        borderTop: groupIndex > 0 ? "1px solid var(--border)" : undefined,
                      }}
                    >
                      <span className="fety-label">{formatTransactionGroupDate(dateISO)}</span>
                    </div>
                    {txns.map((t) => (
                      <TransactionListTile
                        key={t.id}
                        layout="table"
                        transaction={t}
                        store={store}
                        onEdit={() => {
                          if (!onUpdateTransaction) return;
                          setCashFlowEditingTxn(t);
                          setCashFlowEditOpen(true);
                        }}
                        onDelete={
                          onDeleteTransaction ? () => onDeleteTransaction(t.id) : undefined
                        }
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
      {onUpdateTransaction ? (
        <EditTransactionModal
          open={cashFlowEditOpen}
          transaction={cashFlowEditingTxn}
          store={store}
          elevatedOverlay
          onClose={() => {
            setCashFlowEditOpen(false);
            setCashFlowEditingTxn(null);
          }}
          onSave={onUpdateTransaction}
          onDelete={
            onDeleteTransaction && cashFlowEditingTxn ? onDeleteTransaction : undefined
          }
        />
      ) : null}
      {chartMode === "balance" && accountBreakdown.length > 0 ? (
        <div className="fety-balance-account-breakdown">
          <p className="fety-balance-account-breakdown-title">Ending balance by account</p>
          <ul className="fety-balance-account-breakdown-list">
            {accountBreakdown.map(({ account, balance }) => (
              <li key={account.id} className="fety-balance-account-breakdown-row">
                <span>
                  {account.icon} {account.name}
                </span>
                <span
                  className={
                    account.id !== UNLINKED_FUNDS_CHART_ID && isDebtAccount(account)
                      ? "fety-balance-account-breakdown--debt"
                      : undefined
                  }
                >
                  {account.id === UNLINKED_FUNDS_CHART_ID
                    ? formatMoney(balance)
                    : formatAccountBalanceDisplay(account, balance)}
                </span>
              </li>
            ))}
            {accountBreakdown.length > 1 ? (
              <li className="fety-balance-account-breakdown-row fety-balance-account-breakdown-row--total">
                <span>Total</span>
                <span>{formatMoney(breakdownTotal)}</span>
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function MonthlySpendChartWidget() {
  const { store } = widgetLive();
  const [monthsKey, setMonthsKey] = useState<"3" | "6" | "12">("6");
  const months = Number(monthsKey) as SpendTrendMonths;
  const monthlySpendLive = monthsSpending(store, months);
  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
        <div>
          <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", marginBottom: 2 }}>Spending trend</p>
          <p style={{ fontSize: 11, color: "var(--ink-3)" }}>Last {months} months</p>
        </div>
        <WidgetPeriodFilter
          options={SPEND_TREND_OPTIONS}
          value={monthsKey}
          onChange={setMonthsKey}
          ariaLabel="Spending trend range"
        />
      </div>
      <ScrollableChart pointCount={monthlySpendLive.length} height={150} minPointWidth={48}>
        {(width) => (
          <ResponsiveContainer width={width} height={150}>
            <BarChart data={monthlySpendLive} barSize={Math.min(28, Math.max(14, width / monthlySpendLive.length - 12))}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" vertical={false} />
              <XAxis dataKey="m" tick={{ fontSize: 10, fill: "var(--ink-3)", fontFamily: "var(--font-sans)" }} axisLine={false} tickLine={false} interval={0} />
              <YAxis tick={{ fontSize: 10, fill: "var(--ink-3)", fontFamily: "var(--font-sans)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Number(v) / 1000}k`} width={36} />
              <Tooltip formatter={(v: unknown) => [usd(Number(v)), "Spent"]} contentStyle={{ fontSize: 11, borderRadius: 9, border: "1px solid var(--border)", fontFamily: "var(--font-sans)" }} />
              <Bar dataKey="v" fill="var(--ink)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ScrollableChart>
    </div>
  );
}

function SpendingBreakdownWidget() {
  const { store } = widgetLive();
  const narrow = useIsNarrow();
  const [period, setPeriod] = useState<CategorySpendPeriod>("month");
  const donutLive = categorySpendSharesForPeriod(store, period);
  const periodLabel =
    period === "week" ? "This week" : period === "month" ? "This month" : period === "30d" ? "Last 30 days" : "Last 90 days";
  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <div>
          <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)" }}>Where money goes</p>
          <p style={{ fontSize: 11, color: "var(--ink-3)", marginTop: 2 }}>{periodLabel}</p>
        </div>
        <WidgetPeriodFilter options={CATEGORY_PERIOD_OPTIONS} value={period} onChange={setPeriod} ariaLabel="Spending breakdown period" />
      </div>
      <div className={`fety-breakdown-body${narrow ? " fety-breakdown-body-narrow" : ""}`}>
        <ResponsiveContainer width={narrow ? "100%" : 110} height={110}>
          <PieChart>
            <Pie
              data={donutLive.length ? donutLive : [{ name: "None", value: 100 }]}
              dataKey="value"
              innerRadius={32}
              outerRadius={52}
              paddingAngle={2}
              startAngle={90}
              endAngle={-270}
            >
              {(donutLive.length ? donutLive : [{ name: "None", value: 100 }]).map((_, i) => (
                <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="fety-breakdown-legend">
          {donutLive.length ? (
            donutLive.map((d, i) => (
              <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <div style={{ width: 7, height: 7, borderRadius: 2, background: DONUT_COLORS[i % DONUT_COLORS.length], flexShrink: 0 }} />
                <span style={{ fontSize: 11, color: "var(--ink-2)", flex: 1 }}>{d.name}</span>
                <span style={{ fontSize: 11, fontWeight: 600, color: "var(--ink)", fontFamily: "var(--font-sans)" }}>{d.value}%</span>
              </div>
            ))
          ) : (
            <div>
              <p style={{ fontSize: 12, color: "var(--ink)", lineHeight: 1.4 }}>No spending in this period yet.</p>
              <p style={{ fontSize: 11, color: "var(--ink-3)", marginTop: 4, lineHeight: 1.4 }}>
                This widget shows where your money goes across categories — add transactions to see your mix.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const ALL_WIDGETS: WidgetDef[] = [
  // ── Small stat cards ──────────────────────────────────────────────────────────
  {
    id: "stat-balance", label: "Balance", color: "var(--surface)", size: "small",
    preview: () => statPreview("var(--clear)", "Balance", "$2,612", "All accounts"),
    render: () => {
      const { summary: s } = widgetLive();
      return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: "100%" }}>
        <div style={{ width: 9, height: 9, borderRadius: "var(--radius-marker)", background: "var(--clear)", flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 4 }}>Balance</p>
          <p style={{ fontSize: 22, fontWeight: 400, color: "var(--ink)", letterSpacing: "-0.8px", fontFamily: "var(--font-sans)", lineHeight: 1 }}>{usd(s.balance)}</p>
        </div>
      </div>
      );
    },
  },
  {
    id: "stat-money-in", label: "In today", color: "var(--surface)", size: "small",
    preview: () => statPreview("var(--clear)", "In today", "+$350", "Income today"),
    render: () => {
      const { summary: s } = widgetLive();
      return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: "100%" }}>
        <div style={{ width: 9, height: 9, borderRadius: "var(--radius-marker)", background: "var(--clear)", flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 4 }}>In today</p>
          <p style={{ fontSize: 22, fontWeight: 400, color: "var(--lime-dk)", letterSpacing: "-0.8px", fontFamily: "var(--font-sans)", lineHeight: 1 }}>+{usd(s.moneyInToday)}</p>
        </div>
      </div>
      );
    },
  },
  {
    id: "stat-money-out", label: "Out today", color: "var(--surface)", size: "small",
    preview: () => statPreview("var(--trouble)", "Out today", "-$52", "Expenses today"),
    render: () => {
      const { summary: s } = widgetLive();
      return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: "100%" }}>
        <div style={{ width: 9, height: 9, borderRadius: "var(--radius-marker)", background: "var(--trouble)", flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 4 }}>Out today</p>
          <p style={{ fontSize: 22, fontWeight: 400, color: "var(--peach-dk)", letterSpacing: "-0.8px", fontFamily: "var(--font-sans)", lineHeight: 1 }}>-{usd(s.moneyOutToday)}</p>
        </div>
      </div>
      );
    },
  },
  {
    id: "stat-savings", label: "Savings", color: "var(--surface)", size: "small",
    preview: () => statPreview("var(--later)", "Savings", "$5,200", "Goals saved total"),
    render: () => {
      const { summary: s } = widgetLive();
      return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: "100%" }}>
        <div style={{ width: 9, height: 9, borderRadius: "var(--radius-marker)", background: "var(--later)", flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 4 }}>Savings</p>
          <p style={{ fontSize: 22, fontWeight: 400, color: "var(--later-dk)", letterSpacing: "-0.8px", fontFamily: "var(--font-sans)", lineHeight: 1 }}>{usd(s.savingsTotal)}</p>
        </div>
      </div>
      );
    },
  },
  {
    id: "stat-monthly-net", label: "Monthly Net", color: "var(--surface)", size: "small",
    preview: () => statPreview("var(--clear)", "Monthly Net", "+$2,450", "September"),
    render: () => (
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: "100%" }}>
        <div style={{ width: 9, height: 9, borderRadius: "var(--radius-marker)", background: "var(--clear)", flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 4 }}>Monthly Net</p>
          <p style={{ fontSize: 22, fontWeight: 400, color: "var(--lime-dk)", letterSpacing: "-0.8px", fontFamily: "var(--font-sans)", lineHeight: 1 }}>+$2,450</p>
        </div>
      </div>
    ),
  },
  {
    id: "stat-weekly-spend", label: "Weekly Spend", color: "var(--surface)", size: "small",
    preview: () => statPreview("var(--ink)", "Weekly Spend", "$634", "This week"),
    render: () => (
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: "100%" }}>
        <div style={{ width: 9, height: 9, borderRadius: "var(--radius-marker)", background: "var(--ink)", flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 4 }}>Weekly Spend</p>
          <p style={{ fontSize: 22, fontWeight: 400, color: "var(--ink)", letterSpacing: "-0.8px", fontFamily: "var(--font-sans)", lineHeight: 1 }}>$634</p>
        </div>
      </div>
    ),
  },
  {
    id: "stat-remaining", label: "Budget Remaining", color: "var(--surface)", size: "small",
    preview: () => statPreview("var(--ink-3)", "Budget Remaining", "$2,028", "This month"),
    render: () => (
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: "100%" }}>
        <div style={{ width: 9, height: 9, borderRadius: "var(--radius-marker)", background: "var(--ink-3)", flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 4 }}>Budget Remaining</p>
          <p style={{ fontSize: 22, fontWeight: 400, color: "var(--ink)", letterSpacing: "-0.8px", fontFamily: "var(--font-sans)", lineHeight: 1 }}>$2,028</p>
        </div>
      </div>
    ),
  },

  // ── Half-width detailed widgets ────────────────────────────────────────────────
  {
    id: "weekly-power", label: "Weekly affordability", color: "var(--amber)", size: "half",
    preview: () => statPreview("var(--amber-dk)", "Affordability", "$140", "22% of $640 budget"),
    render: () => {
      const { summary: s } = widgetLive();
      return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <p className="fety-label" style={{ marginBottom: 8 }}>Affordability · this week</p>
        <p className="fety-figure" style={{ fontSize: 48 }}>{usd(s.weeklySpendingPower)}</p>
        <p style={{ fontSize: 13, color: "var(--ink-2)", marginTop: 8 }}>Available after bills you have on file</p>
        <div style={{ marginTop: 16, height: 6, background: "rgba(17,17,17,0.12)", borderRadius: "var(--radius-track)" }}>
          <div style={{ width: `${s.weeklyUsedPct}%`, height: "100%", background: "var(--amber-dk)", borderRadius: "var(--radius-track)" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
          <span style={{ fontSize: 10, fontFamily: "var(--font-sans)", color: "var(--ink-3)" }}>{usd(s.weeklySpendingPower)} of {usd(s.weeklyBudget)} weekly budget</span>
          <span style={{ fontSize: 10, fontFamily: "var(--font-sans)", color: "var(--ink-2)" }}>{s.weeklyUsedPct}%</span>
        </div>
      </div>
      );
    },
  },
  {
    id: "daily-limit", label: "Daily spending limit", color: "var(--surface)", size: "half",
    preview: () => statPreview("var(--chart-dk)", "Daily Spending Limit", "$20", "Stay on budget today"),
    render: () => (
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: "rgba(0,0,0,0.5)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.16em" }}>Daily Limit</p>
        <p style={{ fontSize: 42, fontWeight: 400, color: "var(--ink)", letterSpacing: "-2px", lineHeight: 1 }}>$20</p>
        <p style={{ fontSize: 12, color: "rgba(0,0,0,0.5)", marginTop: 6 }}>Remaining today to stay on track</p>
        <div style={{ marginTop: 16, display: "flex", gap: 4 }}>
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} style={{ flex: 1, height: 28, borderRadius: 6, background: i < 5 ? "rgba(0,0,0,0.18)" : "rgba(0,0,0,0.07)", display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 4 }}>
              <span style={{ fontSize: 8, color: "rgba(0,0,0,0.4)", fontWeight: 600 }}>{["M","T","W","T","F","S","S"][i]}</span>
            </div>
          ))}
        </div>
        <p style={{ fontSize: 10, color: "rgba(0,0,0,0.4)", marginTop: 6 }}>5 days spent · 2 days left</p>
      </div>
    ),
  },
  {
    id: "balance-chart", label: "Balance", color: "var(--surface)", size: "full",
    preview: () => statPreview("var(--clear-dk)", "Balance", "$2,612", "Daily ending balance · filterable"),
    render: () => <BalanceChartWidget />,
  },
  {
    id: "monthly-spend-chart", label: "Spending Trend", color: "var(--surface)", size: "half",
    preview: () => statPreview("var(--ink)", "Spending Trend", "$3,650", "Bar chart · 3 / 6 / 12 months"),
    render: () => <MonthlySpendChartWidget />,
  },
  {
    id: "income-allocation", label: "Income Allocation", color: "var(--surface)", size: "half",
    preview: () => statPreview("var(--ink)", "Income Allocation", "3 slices", "Monthly income split"),
    render: () => {
      const { store } = widgetLive();
      const insight = analyzeStore(store);
      return (
        <div>
          <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", marginBottom: 8 }}>Income allocation</p>
          <IncomeAllocationChart analysis={insight} size={180} />
        </div>
      );
    },
  },
  {
    id: "spending-breakdown", label: "Spending Breakdown", color: "var(--surface)", size: "half",
    preview: () => statPreview("var(--ink-3)", "Spending Breakdown", "5 categories", "Donut · week / month / 30D / 90D"),
    render: () => <SpendingBreakdownWidget />,
  },
  {
    id: "budget-remaining", label: "Budget Health", color: "var(--surface)", size: "half",
    preview: () => statPreview("var(--ink)", "Budget Health", "$477 left", "Progress bars · top 4 categories"),
    render: () => {
      const { summary: s } = widgetLive();
      const cats = s.categoriesWithSpent.slice().sort((a, b) => b.spent / Math.max(b.monthlyBudget, 1) - a.spent / Math.max(a.monthlyBudget, 1)).slice(0, 4);
      const totalBudget = s.categoriesWithSpent.reduce((acc, c) => acc + c.monthlyBudget, 0);
      const totalSpent = s.categoriesWithSpent.reduce((acc, c) => acc + c.spent, 0);
      const left = Math.max(0, totalBudget - totalSpent);
      return (
      <div>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 14 }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)" }}>Budget Health</p>
          <span style={{ fontSize: 11, fontWeight: 600, color: "var(--lime-dk)", background: "var(--lime)", borderRadius: 99, padding: "2px 9px" }}>{usd(left)} left</span>
        </div>
        {cats.map(c => {
          const pct = Math.min(100, Math.round((c.spent / Math.max(c.monthlyBudget, 1)) * 100));
          return (
            <div key={c.id} style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ fontSize: 11, color: "var(--ink-2)" }}>{c.icon} {c.name}</span>
                <span style={{ fontSize: 10, fontFamily: "var(--font-sans)", color: pct >= 100 ? "var(--peach-dk)" : "var(--ink-3)" }}>{usd(c.spent)} / {usd(c.monthlyBudget)}</span>
              </div>
              <div style={{ height: 5, background: "var(--bg)", borderRadius: 99 }}>
                <div style={{ width: `${pct}%`, height: "100%", background: pct >= 100 ? "var(--trouble-dk)" : pct >= 80 ? "var(--amber-dk)" : "var(--ink)", borderRadius: "var(--radius-track)" }} />
              </div>
            </div>
          );
        })}
      </div>
      );
    },
  },
  {
    id: "next-paycheck", label: "Next Paycheck", color: "var(--later)", size: "half",
    preview: () => statPreview("var(--lav-dk)", "Next Paycheck", "Sept 15", "$2,800 · 2 days away"),
    render: () => {
      const { store } = widgetLive();
      const nextIncome = store.transactions
        .filter((t) => flowForTransactionType(store, t.type) === "income" && t.dateISO >= todayISO())
        .sort((a, b) => a.dateISO.localeCompare(b.dateISO))[0];
      const payDate = nextIncome ? new Date(`${nextIncome.dateISO}T12:00:00`) : null;
      const payLabel = payDate ? payDate.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—";
      const payAmt = nextIncome ? Math.abs(nextIncome.amount) : 0;
      const balanceAfterPay = nextIncome
        ? endingBalanceOnDate(store, nextIncome.dateISO)
        : endingBalanceOnDate(store, todayISO());
      return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: "rgba(0,0,0,0.5)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.16em" }}>Next Paycheck</p>
        <p style={{ fontSize: 36, fontWeight: 400, color: "var(--ink)", letterSpacing: "-1.5px", lineHeight: 1 }}>{payLabel}</p>
        <p style={{ fontSize: 28, fontWeight: 400, color: "var(--lav-dk)", letterSpacing: "-1px", lineHeight: 1, marginTop: 4 }}>{nextIncome ? usd(payAmt) : "—"}</p>
        <p style={{ fontSize: 12, color: "rgba(0,0,0,0.5)", marginTop: 8 }}>{nextIncome ? nextIncome.desc : "No upcoming income on file"}</p>
        <div style={{ background: "rgba(255,255,255,0.4)", borderRadius: 10, padding: "10px 12px", marginTop: 16 }}>
          <p style={{ fontSize: 10, color: "rgba(0,0,0,0.5)", marginBottom: 2 }}>Balance after next income</p>
          <p style={{ fontSize: 18, fontWeight: 400, color: "var(--lav-dk)", fontFamily: "var(--font-sans)" }}>{usd(balanceAfterPay)}</p>
        </div>
      </div>
      );
    },
  },
  {
    id: "savings-goal", label: "Savings Goals", color: "var(--surface)", size: "full",
    preview: () => statPreview("var(--mint-dk)", "Savings Goals", "4 goals", "Emergency 65% · Vacation 48%"),
    render: () => {
      const { store } = widgetLive();
      const goalRows = store.goals;
      if (goalRows.length === 0) {
        return (
          <div>
            <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", marginBottom: 10 }}>Savings Goals</p>
            <p style={{ fontSize: 14, color: "var(--ink)", lineHeight: 1.45, marginBottom: 8 }}>
              You don&apos;t have a financial goal yet.
            </p>
            <p style={{ fontSize: 12, color: "var(--ink-2)", lineHeight: 1.45, marginBottom: 14 }}>
              Goals help you give your money a purpose and track progress toward something you want to accomplish.
            </p>
            <p style={{ fontSize: 11, color: "var(--ink-3)" }}>Open Goals in the navigation to create one.</p>
          </div>
        );
      }
      return (
      <div>
        <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", marginBottom: 16 }}>Savings Goals</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
          {goalRows.map(g => {
            const saved = goalSavedTotal(store, g);
            const pct = g.target > 0 ? Math.round((saved / g.target) * 100) : 0;
            return (
              <div key={g.id} style={{ background: "var(--bg)", borderRadius: 12, padding: "14px 16px" }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
                  <span style={{ fontSize: 18 }}>{g.icon}</span>
                  <div>
                    <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)" }}>{g.name}</p>
                    <p style={{ fontSize: 10, color: "var(--ink-3)" }}>Target: {g.targetDate}</p>
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span style={{ fontSize: 14, fontWeight: 400, color: "var(--ink)", fontFamily: "var(--font-sans)" }}>{usd(saved)}</span>
                  <span style={{ fontSize: 10, color: "var(--ink-3)", alignSelf: "flex-end" }}>of {usd(g.target)}</span>
                </div>
                <div style={{ height: 5, background: "var(--border)", borderRadius: 99 }}>
                  <div style={{ width: `${Math.min(pct, 100)}%`, height: "100%", background: "var(--later)", borderRadius: 99 }} />
                </div>
                <p style={{ fontSize: 10, color: "var(--ink-3)", marginTop: 4 }}>{pct}% complete</p>
              </div>
            );
          })}
        </div>
      </div>
      );
    },
  },
  {
    id: "biggest-bill", label: "Largest Upcoming Bill", color: "var(--peach)", size: "half",
    preview: () => statPreview("var(--peach-dk)", "Largest Upcoming Bill", "$2,000", "Rent · due Oct 1"),
    render: () => {
      const { store } = widgetLive();
      const now = new Date();
      const upcoming = store.bills
        .map((b) => {
          const next = nextBillOccurrenceOnOrAfter(b, now);
          return { ...b, due: next ? new Date(`${next}T12:00:00`) : null };
        })
        .filter((b): b is typeof b & { due: Date } => b.due != null)
        .sort((a, b) => a.due.getTime() - b.due.getTime());
      const top = upcoming[0];
      const list = upcoming.slice(0, 3);
      return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: "rgba(0,0,0,0.5)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.16em" }}>Largest Upcoming Bill</p>
        <p style={{ fontSize: 42, fontWeight: 400, color: "var(--ink)", letterSpacing: "-2px", lineHeight: 1 }}>{top ? usd(top.amount) : "—"}</p>
        <p style={{ fontSize: 14, fontWeight: 600, color: "rgba(0,0,0,0.6)", marginTop: 6 }}>{top?.name ?? "No bills"}</p>
        <p style={{ fontSize: 12, color: "rgba(0,0,0,0.45)", marginTop: 2 }}>{top ? `Due ${top.due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Add bills in Budget"}</p>
        <div style={{ marginTop: "auto", paddingTop: 16, display: "flex", flexDirection: "column", gap: 6 }}>
          {list.map(b => (
            <div key={b.id} style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(0,0,0,0.08)", paddingTop: 6 }}>
              <span style={{ fontSize: 11, color: "rgba(0,0,0,0.6)" }}>{b.name}</span>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: "var(--ink)", fontFamily: "var(--font-sans)" }}>{usd(b.amount)}</span>
                <span style={{ fontSize: 10, color: "rgba(0,0,0,0.4)", marginLeft: 6 }}>{b.due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
      );
    },
  },
];

const DASHBOARD_WIDGET_BY_ID = new Map(ALL_WIDGETS.map((w) => [w.id, { id: w.id, size: w.size }]));

// ─── Widget Picker Panel (push sidebar) ─────────────────────────────────────────
function WidgetEducationCard({
  widgetId,
  active,
  recommended,
  reasons,
  onToggle,
}: {
  widgetId: string;
  active: boolean;
  recommended: boolean;
  reasons: string[];
  onToggle: () => void;
}) {
  const def = getWidgetDefinition(widgetId);
  const widget = ALL_WIDGETS.find((w) => w.id === widgetId);
  const [open, setOpen] = useState(false);
  if (!widget) return null;
  const name = def?.name ?? widget.label;
  const short = def?.shortDescription ?? (widget.size === "full" ? "Full width" : widget.size === "half" ? "Half width" : "Stat card");

  return (
    <div
      style={{
        borderRadius: 12,
        border: `1.5px solid ${active ? "var(--ink)" : "var(--border)"}`,
        overflow: "hidden",
        background: active ? "var(--bg)" : "var(--surface)",
        transition: "all 0.13s",
      }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
        style={{ cursor: "pointer" }}
      >
        <div style={{ padding: "10px 12px", borderBottom: `1px solid ${active ? "rgba(0,0,0,0.08)" : "var(--border)"}` }}>
          {widget.preview()}
        </div>
        <div style={{ padding: "8px 12px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <p style={{ fontSize: 11, fontWeight: 600, color: "var(--ink)" }}>{name}</p>
            {recommended ? (
              <span style={{ fontSize: 9, fontWeight: 600, color: "var(--ink-2)", background: "var(--amber)", borderRadius: 99, padding: "2px 7px", flexShrink: 0 }}>
                For you
              </span>
            ) : null}
          </div>
          <p style={{ fontSize: 9, color: "var(--ink-3)", marginTop: 2 }}>{short}</p>
          {reasons.length > 0 ? (
            <div style={{ marginTop: 6 }}>
              <p style={{ fontSize: 9, fontWeight: 600, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Why you&apos;re seeing this</p>
              <p style={{ fontSize: 9, color: "var(--ink-2)", marginTop: 2 }}>
                {reasons.slice(0, 2).join(" · ")}
              </p>
            </div>
          ) : null}
        </div>
      </div>
      {def ? (
        <div style={{ borderTop: "1px solid var(--border)" }}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpen((v) => !v);
            }}
            style={{
              width: "100%",
              textAlign: "left",
              padding: "8px 12px",
              border: "none",
              background: "transparent",
              cursor: "pointer",
              fontSize: 10,
              fontWeight: 600,
              color: "var(--ink-2)",
            }}
          >
            {open ? "Hide details" : "What is this?"}
          </button>
          {open ? (
            <div style={{ padding: "0 12px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
              <div>
                <p style={{ fontSize: 9, fontWeight: 600, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>What is this?</p>
                <p style={{ fontSize: 11, color: "var(--ink-2)", marginTop: 2 }}>{def.shortDescription}</p>
              </div>
              <div>
                <p style={{ fontSize: 9, fontWeight: 600, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>What does it show?</p>
                <p style={{ fontSize: 11, color: "var(--ink-2)", marginTop: 2 }}>{def.whatItShows}</p>
              </div>
              <div>
                <p style={{ fontSize: 9, fontWeight: 600, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Why does it matter?</p>
                <p style={{ fontSize: 11, color: "var(--ink-2)", marginTop: 2 }}>{def.whyItMatters}</p>
              </div>
              <div>
                <p style={{ fontSize: 9, fontWeight: 600, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>How can I use it?</p>
                <ul style={{ margin: "4px 0 0", paddingLeft: 16 }}>
                  {def.financialPlanningUses.map((use) => (
                    <li key={use} style={{ fontSize: 11, color: "var(--ink-2)", marginBottom: 2 }}>{use}</li>
                  ))}
                </ul>
              </div>
              {def.dataRequirements.length > 0 ? (
                <div>
                  <p style={{ fontSize: 9, fontWeight: 600, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Data source</p>
                  <p style={{ fontSize: 11, color: "var(--ink-2)", marginTop: 2 }}>{def.dataRequirements.join(", ")}</p>
                </div>
              ) : null}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle();
                }}
                style={{
                  marginTop: 4,
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: "1px solid var(--ink)",
                  background: active ? "var(--ink)" : "var(--surface)",
                  color: active ? "#fff" : "var(--ink)",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {active ? "Remove from dashboard" : "Add to dashboard"}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function WidgetPicker({
  pinned,
  assessment,
  onDashboardToggle,
  onRestoreRecommended,
  onClose,
  variant = "sidebar",
}: {
  pinned: string[];
  assessment: FinancialAssessment;
  onDashboardToggle: (id: string) => void;
  onRestoreRecommended: () => void;
  onClose: () => void;
  variant?: "sidebar" | "inline";
}) {
  const inline = variant === "inline";
  const recommendedIds = assessment.prioritizedWidgets
    .filter((r) => r.recommended)
    .sort((a, b) => a.priority - b.priority)
    .map((r) => r.widgetId)
    .filter((id) => ALL_WIDGETS.some((w) => w.id === id));

  const renderCard = (id: string) => {
    const rec = recommendationForWidget(assessment, id);
    return (
      <WidgetEducationCard
        key={`${inline ? "inline" : "side"}-${id}`}
        widgetId={id}
        active={pinned.includes(id)}
        recommended={isWidgetRecommended(assessment, id)}
        reasons={rec?.reasons ?? []}
        onToggle={() => onDashboardToggle(id)}
      />
    );
  };

  return (
    <div
      className={inline ? "fety-widget-picker fety-widget-picker-inline" : "fety-widget-picker fety-widget-picker-sidebar"}
      style={inline ? undefined : {
        width: 320, flexShrink: 0, borderLeft: "1px solid var(--border)",
        background: "var(--surface)", display: "flex", flexDirection: "column",
        height: "100%", overflow: "hidden",
      }}
    >
      <div className="fety-widget-picker-header" style={inline ? undefined : { display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: "16px 18px", borderBottom: "1px solid var(--border)", flexShrink: 0 }}>
        <div>
          <p style={{ fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>Customize Dashboard</p>
          <p style={{ fontSize: 10, color: "var(--ink-3)", marginTop: 2 }}>
            {inline
              ? "Toggle widgets below, then drag them into place on this screen."
              : `${pinned.length} widget${pinned.length !== 1 ? "s" : ""} active`}
          </p>
        </div>
        <button type="button" onClick={onClose} className="fety-widget-picker-done" style={inline ? undefined : { width: 28, height: 28, borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginLeft: 10 }}>
          {inline ? "Done" : (
            <svg width="11" height="11" viewBox="0 0 11 11" fill="none"><path d="M2 2l7 7M9 2l-7 7" stroke="var(--ink-3)" strokeWidth="1.5" strokeLinecap="round"/></svg>
          )}
        </button>
      </div>
      <div className="fety-widget-picker-body" style={inline ? undefined : { flex: 1, overflowY: "auto", padding: "10px 14px" }}>
        <div style={{ marginBottom: 14 }}>
          <button
            type="button"
            onClick={onRestoreRecommended}
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--bg)",
              color: "var(--ink-2)",
              fontSize: 11,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Restore recommended layout
          </button>
        </div>

        {recommendedIds.length > 0 ? (
          <div className="fety-widget-picker-group" style={inline ? undefined : { marginBottom: 18 }}>
            <p className="fety-widget-picker-group-label" style={inline ? undefined : { fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>
              Recommended for you
            </p>
            <div style={{ marginBottom: 10, padding: "10px 12px", borderRadius: 10, background: "var(--bg)", border: "1px solid var(--border)" }}>
              <p style={{ fontSize: 10, fontWeight: 600, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Why you&apos;re seeing this</p>
              <p style={{ fontSize: 11, color: "var(--ink-2)", marginTop: 4, lineHeight: 1.45 }}>
                {assessment.financialStory.summary || "Based on what you've told me, these are the things I think will be most useful for you."}
              </p>
              {assessment.needs[0] ? (
                <p style={{ fontSize: 11, color: "var(--ink-2)", marginTop: 6, lineHeight: 1.4 }}>
                  We noticed that {assessment.needs[0].label.toLowerCase()} is one of the areas that may be most useful for you to monitor.
                </p>
              ) : null}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {recommendedIds.map(renderCard)}
            </div>
          </div>
        ) : null}

        <div className="fety-widget-picker-group" style={inline ? undefined : { marginBottom: 8 }}>
          <p className="fety-widget-picker-group-label" style={inline ? undefined : { fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>
            By size
          </p>
          <p style={{ fontSize: 10, color: "var(--ink-3)", marginBottom: 8, lineHeight: 1.4 }}>
            New widgets land beside others of the same size — chips and cards share a row when there is room.
          </p>
        </div>

        {WIDGET_SIZE_SECTIONS.map((section) => {
          const ids = ALL_WIDGETS.filter((w) => w.size === section.size).map((w) => w.id);
          if (ids.length === 0) return null;
          return (
            <div key={section.size} className="fety-widget-picker-group" style={inline ? undefined : { marginBottom: 18 }}>
              <p className="fety-widget-picker-group-label" style={inline ? undefined : { fontSize: 10, fontWeight: 400, color: "var(--ink-3)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>
                {section.label}
              </p>
              <p style={{ fontSize: 10, color: "var(--ink-3)", marginBottom: 8, lineHeight: 1.4 }}>{section.hint}</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {ids.map(renderCard)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


// ─── Right Icon Panel ──────────────────────────────────────────────────────────
function RightPanel({
  viewMode, setViewMode, onCalendar,
}: {
  viewMode: ViewMode; setViewMode: (v: ViewMode) => void;
  onCalendar: () => void;
}) {
  const [activeFilter, setActiveFilter] = useState(false);
  const [chartType,    setChartType   ] = useState<"area" | "bar">("area");

  const ic = (active: boolean) => active ? "#fff" : "var(--ink-3)";

  const Btn = ({ title, active, onClick, children }: { title: string; active: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button title={title} onClick={onClick} style={{ width: 36, height: 36, borderRadius: 10, border: "none", cursor: "pointer", background: active ? "var(--ink)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", transition: "background 0.14s" }}>
      {children}
    </button>
  );

  return (
    <div style={{ width: 52, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", padding: "14px 0", gap: 4, background: "var(--surface)", borderLeft: "1px solid var(--border)" }}>

      {/* View mode */}
      <Btn title={viewMode === "cards" ? "Switch to list" : "Switch to cards"} active={viewMode === "list"} onClick={() => setViewMode(viewMode === "cards" ? "list" : "cards")}>
        {viewMode === "cards"
          ? <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><rect x="1" y="1" width="5.5" height="5.5" rx="1.5" stroke={ic(false)} strokeWidth="1.4"/><rect x="8.5" y="1" width="5.5" height="5.5" rx="1.5" stroke={ic(false)} strokeWidth="1.4"/><rect x="1" y="8.5" width="5.5" height="5.5" rx="1.5" stroke={ic(false)} strokeWidth="1.4"/><rect x="8.5" y="8.5" width="5.5" height="5.5" rx="1.5" stroke={ic(false)} strokeWidth="1.4"/></svg>
          : <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M2 4h11M2 7.5h11M2 11h11" stroke={ic(viewMode === "list")} strokeWidth="1.4" strokeLinecap="round"/></svg>
        }
      </Btn>

      {/* Chart type */}
      <Btn title="Toggle chart style" active={chartType === "bar"} onClick={() => setChartType(chartType === "area" ? "bar" : "area")}>
        {(() => {
          const isBar = chartType === "bar";
          const c = ic(isBar);
          return isBar
            ? <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><rect x="1" y="6" width="3" height="7" rx="1" fill={c}/><rect x="6" y="3" width="3" height="10" rx="1" fill={c}/><rect x="11" y="8" width="3" height="5" rx="1" fill={c}/></svg>
            : <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M1 11l3.5-4 3 2L11 4l3 2" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>;
        })()}
      </Btn>

      {/* Filter */}
      <Btn title="Filter data" active={activeFilter} onClick={() => setActiveFilter(!activeFilter)}>
        <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
          <path d="M1.5 3.5h12M4 7.5h7M6.5 11.5h2" stroke={ic(activeFilter)} strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      </Btn>

      {/* Calendar — opens calendar page */}
      <Btn title="Financial calendar" active={false} onClick={onCalendar}>
        <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
          <rect x="1.5" y="2.5" width="12" height="11" rx="2" stroke={ic(false)} strokeWidth="1.4"/>
          <path d="M1.5 6h12M5 1.5v2M10 1.5v2" stroke={ic(false)} strokeWidth="1.4" strokeLinecap="round"/>
          <circle cx="5" cy="9.5" r="0.8" fill={ic(false)}/>
          <circle cx="7.5" cy="9.5" r="0.8" fill={ic(false)}/>
          <circle cx="10" cy="9.5" r="0.8" fill={ic(false)}/>
        </svg>
      </Btn>

      <div style={{ flex: 1 }} />

      {/* Refresh */}
      <Btn title="Refresh data" active={false} onClick={() => {}}>
        <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
          <path d="M13 7.5A5.5 5.5 0 012.5 10" stroke={ic(false)} strokeWidth="1.4" strokeLinecap="round"/>
          <path d="M2 7.5A5.5 5.5 0 0112.5 5" stroke={ic(false)} strokeWidth="1.4" strokeLinecap="round"/>
          <path d="M10.5 5h2.5V2.5" stroke={ic(false)} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M4.5 10H2v2.5" stroke={ic(false)} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </Btn>

    </div>
  );
}

// ─── Calendar View ─────────────────────────────────────────────────────────────
function CalendarView({
  store,
  transactionTypes,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onAddCalendarNote,
  onUpdateCalendarNote,
  onDeleteCalendarNote,
  dayOpenRequest,
  onConsumeDayOpenRequest,
}: {
  store: FetyStore;
  transactionTypes: FetyTransactionType[];
  onAddTransaction: ReturnType<typeof useFetyData>["addTransaction"];
  onUpdateTransaction: ReturnType<typeof useFetyData>["updateTransaction"];
  onDeleteTransaction: ReturnType<typeof useFetyData>["deleteTransaction"];
  onAddCalendarNote: (dateISO: string, text: string) => void;
  onUpdateCalendarNote: (dateISO: string, noteId: string, text: string) => void;
  onDeleteCalendarNote: (dateISO: string, noteId: string) => void;
  dayOpenRequest?: CalendarDayOpenRequest | null;
  onConsumeDayOpenRequest?: () => void;
}) {
  const [calView, setCalView] = useState<CalView>("monthly");
  const [focusDate, setFocusDate] = useState(() => new Date());
  const [selected, setSelected] = useState<string | null>(null);
  const year = focusDate.getFullYear();
  const calendarMap = useMemo(() => buildCalendarMap(store, year), [store, year]);

  const jumpToDateISO = useCallback(
    (iso: string) => {
      const d = new Date(`${iso}T12:00:00`);
      if (!Number.isNaN(d.getTime())) {
        if (d.getFullYear() !== year) setFocusDate(d);
        setSelected(iso);
      }
    },
    [year],
  );

  const addMonth = (n: number) => {
    setSelected(null);
    setFocusDate((p) => { const d = new Date(p); d.setMonth(d.getMonth() + n); return d; });
  };
  const addWeek = (n: number) => {
    setSelected(null);
    setFocusDate((p) => { const d = new Date(p); d.setDate(d.getDate() + n * 7); return d; });
  };
  const addDay = (n: number) => setFocusDate((p) => { const d = new Date(p); d.setDate(d.getDate() + n); return d; });
  const selectDay = (key: string) => setSelected((prev) => (prev === key ? null : key));

  const selectedDay = selected ? calendarMap.get(selected) ?? null : null;
  const panelISO = calView === "daily" ? CAL_KEY(focusDate) : selected;
  const panelDay = panelISO ? calendarMap.get(panelISO) ?? null : null;

  useEffect(() => {
    if (calView === "daily") setSelected(CAL_KEY(focusDate));
  }, [calView, focusDate]);

  useEffect(() => {
    if (!dayOpenRequest) return;
    const d = new Date(`${dayOpenRequest.dateISO}T12:00:00`);
    if (Number.isNaN(d.getTime())) {
      onConsumeDayOpenRequest?.();
      return;
    }
    setCalView("daily");
    setFocusDate(d);
    setSelected(dayOpenRequest.dateISO);
    onConsumeDayOpenRequest?.();
  }, [dayOpenRequest, onConsumeDayOpenRequest]);

  const VIEWS: { id: CalView; label: string }[] = [
    { id: "daily", label: "Daily" },
    { id: "weekly", label: "Weekly" },
    { id: "biweekly", label: "Bi-Weekly" },
    { id: "monthly", label: "Monthly" },
  ];

  const navBack = () => {
    if (calView === "daily") addDay(-1);
    else if (calView === "monthly") addMonth(-1);
    else if (calView === "biweekly") addWeek(-2);
    else addWeek(-1);
  };
  const navForward = () => {
    if (calView === "daily") addDay(1);
    else if (calView === "monthly") addMonth(1);
    else if (calView === "biweekly") addWeek(2);
    else addWeek(1);
  };

  const renderCalendarDayDetail = (variant: "sidebar" | "inline") => (
    <CalendarSidePanel
      variant={variant}
      calView={calView}
      year={year}
      selectedISO={panelISO}
      day={panelDay}
      categories={store.categories}
      ledgerStore={store}
      transactionTypes={transactionTypes}
      dayNotes={panelISO ? notesForCalendarDay(store.calendarNotes, panelISO) : []}
      onAddNote={onAddCalendarNote}
      onUpdateNote={onUpdateCalendarNote}
      onDeleteNote={onDeleteCalendarNote}
      onJumpToDate={jumpToDateISO}
      onClose={() => setSelected(null)}
      onAddTransaction={onAddTransaction}
      onUpdateTransaction={onUpdateTransaction}
      onDeleteTransaction={onDeleteTransaction}
    />
  );

  return (
    <div className="fety-calendar-root" data-tour-id="calendar" style={{ display: "flex", flexDirection: "column", flex: 1, width: 0, height: "100%", overflow: "hidden" }}>
      <div className="fety-calendar-toolbar" style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 24px", borderBottom: "1px solid var(--border)", background: "var(--surface)", flexShrink: 0, flexWrap: "wrap" }}>
        <div className="fety-calendar-toolbar-views" style={{ display: "inline-flex", background: "var(--bg)", borderRadius: 99, padding: 3, border: "1px solid var(--border)", gap: 2, flexWrap: "wrap" }}>
          {VIEWS.map((v) => (
            <button key={v.id} onClick={() => setCalView(v.id)} style={{ padding: "5px 14px", borderRadius: 99, fontSize: 11.5, fontWeight: 500, border: "none", cursor: "pointer", transition: "all 0.15s", background: calView === v.id ? "var(--ink)" : "transparent", color: calView === v.id ? "#fff" : "var(--ink-2)" }}>
              {v.label}
            </button>
          ))}
        </div>
        <div className="fety-calendar-toolbar-spacer" style={{ flex: 1 }} />
        <div className="fety-calendar-toolbar-nav" style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <button onClick={navBack} style={{ width: 30, height: 30, borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M8 2.5L5 6.5L8 10.5" stroke="#5A5A55" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
          <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", minWidth: 140, textAlign: "center" }}>
            <CalendarPeriodMenu
              calView={calView}
              focusDate={focusDate}
              year={year}
              endingBalanceForDate={(iso) => endingBalanceOnDate(store, iso)}
              onFocusDate={(d) => {
                setFocusDate(d);
                if (calView === "daily") setSelected(CAL_KEY(d));
                else setSelected(null);
              }}
            />
          </span>
          <button onClick={navForward} style={{ width: 30, height: 30, borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M5 2.5L8 6.5L5 10.5" stroke="#5A5A55" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
        </div>
      </div>

      <div className="fety-calendar-body" data-cal-view={calView} style={{ flex: 1, overflow: "hidden", display: "flex", minHeight: 0 }}>
        <div className="fety-calendar-main" style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0 }}>
          <div
            className="fety-calendar-scroll"
            style={{ flex: 1, overflowY: "auto", padding: "16px 20px", minHeight: 0 }}
          >
            {calView === "monthly" && (
              <MonthlyCalGrid
                month={focusDate}
                calendarMap={calendarMap}
                calendarNotes={store.calendarNotes}
                selected={selected}
                onSelect={selectDay}
              />
            )}
            {calView === "weekly" && (
              <WeeklyCalGrid
                anchor={focusDate}
                days={7}
                calendarMap={calendarMap}
                selected={selected}
                onSelect={selectDay}
                store={store}
              />
            )}
            {calView === "biweekly" && (
              <WeeklyCalGrid
                anchor={focusDate}
                days={14}
                calendarMap={calendarMap}
                selected={selected}
                onSelect={selectDay}
                store={store}
              />
            )}
            {calView === "daily" && (
              <>
                <DailyCalView date={focusDate} calendarMap={calendarMap} store={store} />
                {renderCalendarDayDetail("inline")}
              </>
            )}
            {(calView === "weekly" || calView === "biweekly") && renderCalendarDayDetail("inline")}
          </div>
        </div>

        {calView === "monthly" && selected && selectedDay && renderCalendarDayDetail("sidebar")}
      </div>
    </div>
  );
}

// ─── Monthly Calendar Grid ─────────────────────────────────────────────────────
function MonthlyCalGrid({
  month,
  calendarMap,
  calendarNotes,
  selected,
  onSelect,
}: {
  month: Date;
  calendarMap: CalendarMap;
  calendarNotes?: FetyStore["calendarNotes"];
  selected: string | null;
  onSelect: (k: string) => void;
}) {
  const narrow = useIsNarrow();
  const money = narrow ? compactUsd : usd;
  const y = month.getFullYear(), m = month.getMonth();
  const firstDay = new Date(y, m, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(y, m, d));

  const today = new Date();

  return (
    <div className="fety-cal-month-wrap">
    <div className="fety-cal-month-inner">
      {/* Day headers */}
      <div className="fety-cal-month-dow" style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 3, marginBottom: 3 }}>
        {DAYS_SHORT.map(d => (
          <div key={d} style={{ textAlign: "center", fontSize: 10, fontWeight: 600, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.16em", padding: "4px 0" }}>{d}</div>
        ))}
      </div>

      {/* Day cells */}
      <div className="fety-cal-month-grid" style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 3 }}>
        {cells.map((date, i) => {
          if (!date) return <div key={i} />;
          const key  = CAL_KEY(date);
          const data = calendarMap.get(key);
          const isSelected = selected === key;
          const isToday    = date.toDateString() === today.toDateString();
          const net = data ? data.endBal - data.startBal : 0;
          const dayEndBal = data?.endBal ?? 0;

          return (
            <button
              key={key}
              type="button"
              className="fety-cal-day-cell"
              onClick={() => onSelect(key)}
              style={{
                borderRadius: 10, padding: "8px 7px",
                border: isSelected ? "2px solid var(--ink)" : "1px solid var(--border)",
                background: data ? calendarEndingBalanceBg(data.endBal, isSelected) : "var(--surface)",
                cursor: "pointer", textAlign: "left",
                display: "flex", flexDirection: "column", gap: 4,
                transition: "all 0.12s",
                minHeight: 0,
                height: "100%",
              }}
            >
              <div className="fety-cal-day-top" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span
                  className="fety-cal-day-num"
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: data
                      ? isSelected
                        ? calFigureColor(net, dayEndBal, true)
                        : isToday
                          ? "var(--lime-dk)"
                          : calFigureColor(net, dayEndBal)
                      : isSelected
                        ? calSignedColor(net, true)
                        : isToday
                          ? "var(--lime-dk)"
                          : "var(--ink)",
                    lineHeight: 1,
                  }}
                >
                  {date.getDate()}
                </span>
                {hasCalendarNote(calendarNotes, key) ? (
                  <CalendarNoteIcon size={10} className={isSelected ? "fety-cal-day-note-icon--on-dark" : undefined} />
                ) : null}
              </div>

              {data && (
                <div className="fety-cal-day-sheet" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 4, minHeight: 0 }}>
                  <DayActivityCopy data={data} money={money} selected={isSelected} />
                  <CalDayNotePreview notes={calendarNotes ?? {}} dateISO={key} selected={isSelected} />
                  <div className="fety-cal-day-end" style={{ fontSize: 10, color: isSelected ? "rgba(255,255,255,0.6)" : "var(--ink-3)" }}>
                    <span className="fety-cal-day-end-label">End </span>
                    <span style={{ fontFamily: "var(--font-sans)", fontWeight: 600, color: calBalanceColor(data.endBal, isSelected) }}>{money(data.endBal)}</span>
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="fety-cal-month-legend" style={{ display: "flex", gap: 16, marginTop: 12, flexWrap: "wrap" }}>
        {[
          { color: "var(--clear-dk)", label: "Income" },
          { color: "#D97706", label: "Expense" },
          { color: "var(--trouble-dk)", label: "Bill" },
        ].map(l => (
          <div key={l.label} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "var(--ink-3)" }}>
            <div style={{ width: 7, height: 7, borderRadius: "var(--radius-marker)", background: l.color }}/>
            {l.label}
          </div>
        ))}
        <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "var(--ink-3)", marginLeft: 4 }}>
          <div style={{ width: 14, height: 14, borderRadius: 4, background: "rgba(145, 216, 182, 0.55)", border: "1px solid var(--border)" }} />
          Positive Account Balance
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "var(--ink-3)" }}>
          <div style={{ width: 14, height: 14, borderRadius: 4, background: "rgba(255, 217, 107, 0.58)", border: "1px solid var(--border)" }} />
          Zero
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "var(--ink-3)" }}>
          <div style={{ width: 14, height: 14, borderRadius: 4, background: "rgba(255, 111, 94, 0.5)", border: "1px solid var(--border)" }} />
          Negative Account Balance
        </div>
      </div>
    </div>
    </div>
  );
}

// ─── Weekly / Bi-Weekly Grid ───────────────────────────────────────────────────
function WeeklyCalGrid({
  anchor,
  days,
  calendarMap,
  selected,
  onSelect,
  store,
}: {
  anchor: Date;
  days: number;
  calendarMap: CalendarMap;
  selected: string | null;
  onSelect: (k: string) => void;
  store: FetyStore;
}) {
  const narrow = useIsNarrow();
  const money = narrow ? compactUsd : usd;
  // Start from Monday of anchor's week
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() - ((anchor.getDay() + 6) % 7));

  const cols: Date[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    cols.push(d);
  }

  const today = new Date();
  const isBiweekly = days === 14;

  // For bi-weekly, split into two rows of 7
  const rows: Date[][] = isBiweekly
    ? [cols.slice(0, 7), cols.slice(7, 14)]
    : [cols];

  const DayCell = (date: Date) => {
    const key  = CAL_KEY(date);
    const data = calendarMap.get(key);
    const isSelected  = selected === key;
    const isToday     = date.toDateString() === today.toDateString();
    const net = data ? data.endBal - data.startBal : 0;
    const dayEndBal = data?.endBal ?? 0;
    return (
      <button key={key} type="button" className="fety-cal-week-cell" onClick={() => onSelect(key)} style={{ background: data ? calendarEndingBalanceBg(data.endBal, isSelected) : "var(--surface)", border: isSelected ? "2px solid var(--ink)" : "1px solid var(--border)", borderRadius: 12, padding: "12px 10px", cursor: "pointer", textAlign: "left", display: "flex", flexDirection: "column", gap: 8 }}>
        <div>
          <p style={{ fontSize: 10, fontWeight: 600, color: isSelected ? "rgba(255,255,255,0.6)" : "var(--ink-3)", textTransform: "uppercase", letterSpacing: "0.16em" }}>{DAYS_SHORT[date.getDay()]}</p>
          <p
            style={{
              fontSize: 18,
              fontWeight: 400,
              color: data
                ? isSelected
                  ? calFigureColor(net, dayEndBal, true)
                  : isToday
                    ? "var(--lime-dk)"
                    : calFigureColor(net, dayEndBal)
                : isSelected
                  ? calSignedColor(net, true)
                  : isToday
                    ? "var(--lime-dk)"
                    : "var(--ink)",
              letterSpacing: "-0.5px",
              lineHeight: 1.1,
            }}
          >
            {date.getDate()}
          </p>
        </div>
        {data ? (
          <DayActivityCopy data={data} money={money} selected={isSelected} />
        ) : (
          <div style={{ fontSize: 9, color: isSelected ? "rgba(255,255,255,0.4)" : "var(--ink-3)" }}>No activity</div>
        )}
        <CalDayNotePreview notes={store.calendarNotes ?? {}} dateISO={key} selected={isSelected} />
      </button>
    );
  };

  return (
    <div className="fety-cal-week-stack">
      <div className="fety-cal-week-dow">
        {DAYS_SHORT.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      {rows.map((row, ri) => (
        <div key={ri} className="fety-cal-week-row">
          {row.map((date) => DayCell(date))}
        </div>
      ))}
    </div>
  );
}

// ─── Daily Calendar View ───────────────────────────────────────────────────────
function DailyCalView({ date, calendarMap, store }: { date: Date; calendarMap: CalendarMap; store: FetyStore }) {
  const key = CAL_KEY(date);
  const data = calendarMap.get(key);
  const dayEndBal = data?.endBal ?? 0;

  return (
    <div className="fety-cal-daily" style={{ maxWidth: 720, width: "100%", margin: "0 auto", display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <p className="fety-label">What this day looks like</p>
        <h2 style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.03em", margin: "4px 0 0" }}>
          {date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </h2>
      </div>
      <div className="fety-cal-daily-balance-stack" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ background: "var(--surface)", borderRadius: 16, padding: "18px 20px", border: "1px solid var(--border)" }}>
          <p style={{ fontSize: 10, fontWeight: 600, color: "var(--ink-3)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.16em" }}>Starting Balance</p>
          <p style={{ fontSize: 24, fontWeight: 400, color: calDayBalanceColor(data?.startBal ?? 0, dayEndBal), letterSpacing: "-0.8px", fontFamily: "var(--font-sans)" }}>{data ? usd(data.startBal) : "—"}</p>
        </div>
        <div style={{ background: data ? calendarEndingBalanceBgStrong(data.endBal) : "var(--surface)", borderRadius: 16, padding: "18px 20px", border: "1px solid var(--border)" }}>
          <p style={{ fontSize: 10, fontWeight: 600, color: "var(--ink-3)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.16em" }}>Ending Balance</p>
          <p style={{ fontSize: 24, fontWeight: 400, color: calDayBalanceColor(data?.endBal ?? 0, dayEndBal), letterSpacing: "-0.8px", fontFamily: "var(--font-sans)" }}>{data ? usd(data.endBal) : "—"}</p>
        </div>
      </div>

      {/* Income / Expenses sub-totals */}
      {data && (data.income > 0 || data.expenses < 0) && (
        <div className="fety-cal-daily-totals" style={{ display: "flex", gap: 10 }}>
          {data.income > 0 && (
            <div style={{ flex: 1, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: "var(--ink-2)" }}>Total In</span>
              <span style={{ fontFamily: "var(--font-sans)", fontWeight: 600, color: calFigureColor(data.income, dayEndBal), fontSize: 16 }}>+{usd(data.income)}</span>
            </div>
          )}
          {data.expenses < 0 && (
            <div style={{ flex: 1, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: "var(--ink-2)" }}>Total Out</span>
              <span style={{ fontFamily: "var(--font-sans)", fontWeight: 600, color: calFigureColor(data.expenses, dayEndBal), fontSize: 16 }}>{usd(data.expenses)}</span>
            </div>
          )}
        </div>
      )}

      {data ? (
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "14px 16px" }}>
          <p className="fety-label" style={{ marginBottom: 8 }}>On this day</p>
          <DayActivityCopy data={data} money={usd} />
          {!data.items.length ? <p style={{ fontSize: 12, color: "var(--ink-3)", margin: 0 }}>Nothing scheduled or recorded yet.</p> : null}
          <CalendarAccountsBreakdown store={store} dateISO={key} />
        </div>
      ) : null}

      {/* Hour-by-hour balance bar */}
      {data && (
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "18px 20px" }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)", marginBottom: 14 }}>Balance Timeline</p>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 60 }}>
            {(() => {
              const points = [data.startBal];
              let running = data.startBal;
              data.items.forEach(item => { running += item.amount; points.push(running); });
              const min = Math.min(...points) * 0.98;
              const max = Math.max(...points) * 1.02;
              return points.map((v, i) => {
                const h = Math.max(4, ((v - min) / (max - min)) * 56);
                const color = i === 0 ? "var(--ink-3)" : v > points[i - 1] ? "var(--clear)" : "var(--trouble)";
                return (
                  <div key={i} title={`${i === 0 ? "Start" : data.items[i-1].desc}: ${usd(v)}`}
                    style={{ flex: 1, height: h, background: color, borderRadius: 4, transition: "height 0.3s", cursor: "default" }} />
                );
              });
            })()}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 9, color: "var(--ink-3)" }}>
            <span>Start · <span style={{ color: calDayBalanceColor(data.startBal, dayEndBal) }}>{usd(data.startBal)}</span></span>
            <span>End · <span style={{ color: calDayBalanceColor(data.endBal, dayEndBal) }}>{usd(data.endBal)}</span></span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Calendar side panel (day detail + yearly jump + transactions) ─────────────
function CalendarSidePanel({
  variant = "sidebar",
  calView,
  year,
  selectedISO,
  day,
  categories,
  ledgerStore,
  transactionTypes,
  dayNotes,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onJumpToDate,
  onClose,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
}: {
  variant?: "sidebar" | "inline";
  calView: CalView;
  year: number;
  selectedISO: string | null;
  day: CalDay | null;
  categories: BudgetCategory[];
  ledgerStore: FetyStore;
  transactionTypes: FetyTransactionType[];
  dayNotes: import("./types/fety").CalendarDayNote[];
  onAddNote: (dateISO: string, text: string) => void;
  onUpdateNote?: (dateISO: string, noteId: string, text: string) => void;
  onDeleteNote: (dateISO: string, noteId: string) => void;
  onJumpToDate: (iso: string) => void;
  onClose: () => void;
  onAddTransaction: (input: {
    desc: string;
    amount: number;
    type: TransactionType;
    category: string;
    dateISO?: string;
    icon?: string;
    fromAccountId?: string;
    toAccountId?: string;
    goalId?: string;
  }) => void;
  onUpdateTransaction: (
    id: string,
    updates: Partial<{
      desc: string;
      amount: number;
      type: TransactionType;
      category: string;
      dateISO?: string;
      icon: string;
      fromAccountId?: string;
      toAccountId?: string;
      goalId?: string;
    }>,
  ) => void;
  onDeleteTransaction: (id: string) => void;
}) {
  const accounts = ledgerStore.accounts;
  const goals = ledgerStore.goals;
  const defaultTypeId = transactionTypes.find((t) => t.id === "expense")?.id ?? transactionTypes[0]?.id ?? "expense";
  const txById = useMemo(() => new Map(ledgerStore.transactions.map((t) => [t.id, t])), [ledgerStore.transactions]);
  const [showAdd, setShowAdd] = useState(false);
  const [addDesc, setAddDesc] = useState("");
  const [addAmount, setAddAmount] = useState("");
  const [addType, setAddType] = useState<TransactionType>(defaultTypeId);
  const [addCategory, setAddCategory] = useState("");
  const [addFromAccountId, setAddFromAccountId] = useState("");
  const [addToAccountId, setAddToAccountId] = useState("");
  const [addGoalId, setAddGoalId] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const narrow = useIsNarrow();

  const panelInput: React.CSSProperties = {
    width: "100%",
    padding: "7px 9px",
    borderRadius: 8,
    border: "1px solid var(--border)",
    fontSize: 11,
    fontFamily: "inherit",
    background: "var(--surface)",
  };

  const { padding: _panelInputPadding, background: _panelInputBg, ...panelInputShell } = panelInput;

  const renderRoutingSelects = (
    type: TransactionType,
    fromId: string,
    toId: string,
    goalIdVal: string,
    onFrom: (v: string) => void,
    onTo: (v: string) => void,
    onGoal: (v: string) => void,
  ) => {
    const validGoalId = goals.some((g) => g.id === goalIdVal) ? goalIdVal : "";
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <TransactionAccountFields
          store={ledgerStore}
          transactionType={type}
          accounts={accounts}
          fromAccountId={fromId}
          toAccountId={toId}
          onFromAccountId={onFrom}
          onToAccountId={onTo}
          inputStyle={panelInput}
          spreadTransfer
        />
        <div>
          <p className="fety-label" style={{ marginBottom: 4 }}>Apply to goal</p>
          <select
            className="fety-transaction-goal-select"
            value={validGoalId}
            onChange={(e) => onGoal(e.target.value)}
            style={panelInputShell}
            disabled={goals.length === 0}
          >
            <option value="">{goals.length === 0 ? "Create goals on Goals page" : "— None —"}</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>{g.icon} {g.name}</option>
            ))}
          </select>
        </div>
      </div>
    );
  };

  const showBalanceSheet = variant === "sidebar" && calView === "monthly";
  const isSidebar = variant === "sidebar";
  const showClose = isSidebar || calView === "weekly" || calView === "biweekly";

  const submitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!day) return;
    const n = parseFloat(addAmount);
    if (!addDesc.trim() || !Number.isFinite(n) || !addCategory.trim()) return;
    onAddTransaction({
      desc: addDesc.trim(),
      amount: n,
      type: addType,
      category: addCategory,
      dateISO: CAL_KEY(day.date),
      fromAccountId: addFromAccountId || undefined,
      toAccountId: addToAccountId || undefined,
      goalId: addGoalId || undefined,
    });
    setAddDesc("");
    setAddAmount("");
    setAddCategory("");
    setAddFromAccountId("");
    setAddToAccountId("");
    setAddGoalId("");
    setShowAdd(false);
  };

  const openEditTransaction = (item: CalDay["items"][0]) => {
    if (!day) return;
    const dateISO = selectedISO ?? CAL_KEY(day.date);
    const stored = txById.get(item.id);
    setEditingTransaction(
      stored ?? {
        id: item.id,
        dateISO,
        desc: item.desc,
        category: item.category,
        amount: item.amount,
        type: item.txnType,
        icon: item.icon,
      },
    );
    setEditOpen(true);
  };

  return (
    <div
      className={`fety-calendar-side-panel${isSidebar ? "" : " fety-calendar-side-panel--inline"}`}
      style={
        isSidebar
          ? { width: 280, flexShrink: 0, borderLeft: "1px solid var(--border)", background: "var(--surface)", display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 0 }
          : undefined
      }
    >
      {!day ? (
        <div style={{ padding: 20, textAlign: "center", color: "var(--ink-3)", fontSize: 12 }}>Select a day to add notes and transactions.</div>
      ) : (
        <>
          <div className="fety-cal-yearly-day-header" style={{ padding: "14px 16px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <p style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)" }}>
              {day.date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
            </p>
            {showClose ? (
              <button type="button" onClick={onClose} style={{ width: 22, height: 22, borderRadius: 6, border: "1px solid var(--border)", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 2l6 6M8 2l-6 6" stroke="var(--ink-3)" strokeWidth="1.5" strokeLinecap="round"/></svg>
              </button>
            ) : null}
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "14px", minHeight: 0 }}>
            <DayNotesPanel
              dateISO={CAL_KEY(day.date)}
              notes={dayNotes}
              onAddNote={onAddNote}
              onUpdateNote={onUpdateNote}
              onDeleteNote={onDeleteNote}
            />

            {showBalanceSheet && (
              <div style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: "12px 14px", marginBottom: 12 }}>
                <p className="fety-label" style={{ marginBottom: 10 }}>Balance sheet</p>
                {[
                  { label: "Starting", value: usd(day.startBal), color: calDayBalanceColor(day.startBal, day.endBal) },
                  { label: "Income", value: day.income > 0 ? `+${usd(day.income)}` : "—", color: calFigureColor(day.income, day.endBal) },
                  { label: "Expenses", value: day.expenses < 0 ? usd(day.expenses) : "—", color: calFigureColor(day.expenses, day.endBal) },
                  { label: "Ending", value: usd(day.endBal), color: calDayBalanceColor(day.endBal, day.endBal) },
                ].map((r, i) => (
                  <div key={r.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: i > 0 ? 7 : 0, paddingBottom: 7, borderTop: i > 0 ? "1px solid var(--border)" : undefined }}>
                    <span style={{ fontSize: 11, color: "var(--ink-3)" }}>{r.label}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, fontFamily: "var(--font-sans)", color: r.color }}>{r.value}</span>
                  </div>
                ))}
                <CalendarAccountsBreakdown store={ledgerStore} dateISO={CAL_KEY(day.date)} compact />
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <p className="fety-label">Transactions</p>
              <button type="button" onClick={() => setShowAdd((s) => !s)} style={{ fontSize: 10, fontWeight: 600, border: "none", background: "transparent", color: "var(--ink-2)", cursor: "pointer" }}>
                {showAdd ? "Cancel" : "+ Add"}
              </button>
            </div>

            {showAdd && (
              <form onSubmit={submitAdd} style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 10, padding: 10, marginBottom: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="fety-form-desc">
                  <input value={addDesc} onChange={(e) => setAddDesc(e.target.value)} placeholder="Name" style={{ ...panelInput, width: "100%" }} aria-label="Name" />
                </div>
                <CurrencyInput value={addAmount} onChange={setAddAmount} placeholder="0.00" compact style={{ borderRadius: 8 }} />
                <select value={addType} onChange={(e) => setAddType(e.target.value)} style={panelInput}>
                  {transactionTypes.map((tt) => (
                    <option key={tt.id} value={tt.id}>
                      {tt.name}
                    </option>
                  ))}
                </select>
                <TransactionCategorySelect
                  store={ledgerStore}
                  transactionType={addType}
                  value={addCategory}
                  onChange={setAddCategory}
                  style={panelInput}
                  required
                />
                {renderRoutingSelects(addType, addFromAccountId, addToAccountId, addGoalId, setAddFromAccountId, setAddToAccountId, setAddGoalId)}
                <button type="submit" style={{ padding: "7px 0", borderRadius: 8, border: "none", background: "var(--ink)", color: "#fff", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>Save transaction</button>
              </form>
            )}

            {day.items.length === 0 ? (
              <p style={{ fontSize: 11, color: "var(--ink-3)", textAlign: "center", padding: "12px 0" }}>No transactions</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {day.items.map((item) => (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openEditTransaction(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openEditTransaction(item);
                      }
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      background: "var(--bg)",
                      border: "1px solid var(--border)",
                      borderRadius: 10,
                      padding: "9px 11px",
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ fontSize: 15 }}>{item.icon}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 11, fontWeight: 600, color: "var(--ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.desc}</p>
                      <p style={{ fontSize: 9, color: "var(--ink-3)" }}>
                        {item.category}
                        {(() => {
                          const tx = txById.get(item.id);
                          const detail = tx ? formatTransactionDetailLine(tx, ledgerStore) : null;
                          return detail ? ` · ${detail}` : "";
                        })()}
                      </p>
                    </div>
                    <span
                      style={{
                        fontFamily: "var(--font-sans)",
                        fontWeight: 600,
                        fontSize: 11,
                        color:
                          flowForTransactionType(ledgerStore, item.txnType) === "transfer"
                            ? "var(--ink-2)"
                            : item.amount >= 0
                              ? "var(--clear-dk)"
                              : "var(--trouble-dk)",
                        flexShrink: 0,
                      }}
                    >
                      {flowForTransactionType(ledgerStore, item.txnType) === "transfer"
                        ? usdF(Math.abs(item.amount))
                        : `${item.amount >= 0 ? "+" : ""}${usdF(item.amount)}`}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditTransaction(item);
                      }}
                      style={{
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        fontSize: 10,
                        fontWeight: 600,
                        color: "var(--ink-2)",
                        padding: "2px 4px",
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTransaction(item.id);
                      }}
                      title="Remove"
                      style={{ border: "none", background: "transparent", cursor: "pointer", fontSize: 10, color: "var(--trouble-dk)", padding: 2 }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <EditTransactionModal
            open={editOpen}
            transaction={editingTransaction}
            store={ledgerStore}
            onClose={() => {
              setEditOpen(false);
              setEditingTransaction(null);
            }}
            onSave={onUpdateTransaction}
            onDelete={onDeleteTransaction}
          />
        </>
      )}
    </div>
  );
}

// ─── Home (fixed dashboard layout) ─────────────────────────────────────────────
function DashboardView({
  store,
  onTipAction,
  onAddTransaction,
  addTransactionActions,
  onUpdateTransaction,
  onDeleteTransaction,
  onAddCalendarNote,
  onUpdateCalendarNote,
  onDeleteCalendarNote,
  onUpdateProfile,
}: {
  store: FetyStore;
  onTipAction: (action: FetyActionTarget) => void;
  onAddTransaction: ReturnType<typeof useFetyData>["addTransaction"];
  addTransactionActions: import("./components/AddTransactionModal").AddTransactionModalActions;
  onUpdateTransaction: ReturnType<typeof useFetyData>["updateTransaction"];
  onDeleteTransaction: ReturnType<typeof useFetyData>["deleteTransaction"];
  onAddCalendarNote: (dateISO: string, text: string) => void;
  onUpdateCalendarNote: (dateISO: string, noteId: string, text: string) => void;
  onDeleteCalendarNote: (dateISO: string, noteId: string) => void;
  onUpdateProfile: ReturnType<typeof useFetyData>["updateProfile"];
}) {
  const [focusDateISO, setFocusDateISO] = useState(todayISO);
  const focusDate = useMemo(() => new Date(`${focusDateISO}T12:00:00`), [focusDateISO]);
  const summary = useMemo(() => computeSummary(store, focusDate), [store, focusDate]);
  const todaySummary = useMemo(
    () => computeSummary(store, new Date(`${todayISO()}T12:00:00`)),
    [store],
  );
  const analysis = useMemo(() => analyzeStore(store, focusDate), [store, focusDate]);
  liveWidgets = { store, summary, focusDateISO, updateTransaction: onUpdateTransaction, deleteTransaction: onDeleteTransaction };
  return (
    <HomeView
      store={store}
      summary={summary}
      analysis={analysis}
      focusDateISO={focusDateISO}
      onFocusDateChange={setFocusDateISO}
      onAction={onTipAction}
      onAddTransaction={onAddTransaction}
      addTransactionActions={addTransactionActions}
      onUpdateTransaction={onUpdateTransaction}
      onDeleteTransaction={onDeleteTransaction}
      onAddCalendarNote={onAddCalendarNote}
      onUpdateCalendarNote={onUpdateCalendarNote}
      onDeleteCalendarNote={onDeleteCalendarNote}
      onUpdateProfile={onUpdateProfile}
      balanceChart={
        <BalanceChartWidget
          store={store}
          summary={todaySummary}
          onUpdateTransaction={onUpdateTransaction}
          onDeleteTransaction={onDeleteTransaction}
        />
      }
    />
  );
}

// ─── Page Header ───────────────────────────────────────────────────────────────
const PAGE_META: Record<Page, { title: string; sub: string }> = {
  dashboard: { title: "Dashboard", sub: "Calendar, cash flow, and what to focus on next." },
  spending:  { title: "Transactions", sub: "Every dollar in and out of your accounts." },
  budget:    { title: "Budget", sub: "Tracks are ink; coral marks the category that's over." },
  goals:     { title: "Goals", sub: "Money you're holding for later." },
  profile:   { title: "Profile Settings", sub: "Personal info and data preferences." },
  networth:  { title: "Net Worth", sub: "Account balances, debt, and recent activity per account." },
};

// ─── App Root ──────────────────────────────────────────────────────────────────
export default function App() {
  const {
    store,
    summary,
    addTransaction,
    deleteTransaction,
    deleteTransactionsBulk,
    undoLastChange,
    dismissUndo,
    undoOffer,
    exploreLimitToast,
    dismissExploreLimitToast,
    updateTransaction,
    updateBill,
    updateCategoryBudget,
    updateCategory,
    addCategory,
    deleteCategory,
    addBill,
    deleteBill,
    addIncomeStream,
    updateIncomeStream,
    deleteIncomeStream,
    addRecurringTransaction,
    updateRecurringTransaction,
    deleteRecurringTransaction,
    addGoal,
    updateGoal,
    deleteGoal,
    updateProfile,
    updateAccount,
    addAccount,
    deleteAccount,
    reconcileAccount,
    setPinnedWidgets,
    restoreRecommendedWidgets,
    toggleDashboardWidgetLock,
    setLockedDashboardWidgets,
    resetAll,
    startFreshSetup,
    startExplorePlatform,
    completeSetup,
    addCalendarNote,
    updateCalendarNote,
    deleteCalendarNote,
    addTransactionType,
    updateTransactionType,
    deleteTransactionType,
    replaceStoreFromCloud,
  } = useFetyData();

  const cloudAuth = useCloudAuth();
  const isMobileProduct = useIsNarrow();
  const deviceSyncEnabled = isSupabaseClientConfigured();

  const accountSyncSessionActive = cloudAuth.cloudEnabled && Boolean(cloudAuth.session);
  const cloudSync = useCloudStoreSync(
    cloudAuth.session,
    store,
    replaceStoreFromCloud,
    accountSyncSessionActive,
    accountSyncSessionActive && store.onboardingCompleted,
  );

  const transactionTypes = useMemo(() => getTransactionTypes(store), [store]);
  const addTransactionActions = useMemo(
    () => ({
      onAddCategory: addCategory,
      onAddBill: addBill,
      onAddIncomeStream: addIncomeStream,
      onAddRecurringTransaction: addRecurringTransaction,
    }),
    [addCategory, addBill, addIncomeStream, addRecurringTransaction],
  );
  const todaySummaryForBalance = useMemo(
    () => computeSummary(store, new Date(`${todayISO()}T12:00:00`)),
    [store],
  );
  const mobileBalanceChart = useMemo(
    () => (
      <BalanceChartWidget
        store={store}
        summary={todaySummaryForBalance}
        onUpdateTransaction={updateTransaction}
        onDeleteTransaction={deleteTransaction}
      />
    ),
    [store, todaySummaryForBalance, updateTransaction, deleteTransaction],
  );
  const transactionTypeInUse = useCallback(
    (id: string) =>
      store.transactions.some((t) => t.type === id) ||
      (store.recurringTransactions ?? []).some((r) => r.transactionType === id),
    [store.transactions, store.recurringTransactions],
  );

  const [page, setPage] = useState<Page>("dashboard");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [transactionsAccountFilter, setTransactionsAccountFilter] = useState<string | null>(null);
  /** Shown before onboarding for first-time users. */
  const [showSplash, setShowSplash] = useState(true);
  /** Branded marketing home over an existing planner (local or cloud). */
  const [showMarketingHome, setShowMarketingHome] = useState(false);
  const [demoOnboardingScreen, setDemoOnboardingScreen] = useState<GetStartedModalScreen | null>(null);
  const [splashInitialPage, setSplashInitialPage] = useState<SplashPage | null>(null);
  const [inviteSyncCode, setInviteSyncCode] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return consumeSyncCodeFromUrl();
  });

  const handleSplashSyncConnected = useCallback(
    (result: SyncCodeConnectResult) => {
      if (!result.ok) return;
      setInviteSyncCode(null);
      if ("store" in result) {
        replaceStoreFromCloud(result.store);
      }
      setShowSplash(false);
      setPage("dashboard");
    },
    [replaceStoreFromCloud],
  );

  useEffect(() => {
    if (!inviteSyncCode || !store.onboardingCompleted) return;
    setShowSplash(false);
    setPage("profile");
  }, [inviteSyncCode, store.onboardingCompleted]);

  const { pullRemoteStore: pullAccountStore } = cloudSync;

  useEffect(() => {
    if (!cloudAuth.authReady || !cloudAuth.session) return;
    if (store.onboardingCompleted) {
      setShowSplash(false);
      return;
    }
    let active = true;
    void pullAccountStore().then((remote) => {
      if (!active) return;
      setShowSplash(false);
      if (remote?.onboardingCompleted) setPage("dashboard");
    });
    return () => {
      active = false;
    };
  }, [cloudAuth.authReady, cloudAuth.session?.user?.id, store.onboardingCompleted, pullAccountStore]);

  const handleCloudLoginSuccess = useCallback(async () => {
    await cloudSync.pullRemoteStore();
    setShowSplash(false);
    setShowMarketingHome(false);
    setPage("dashboard");
  }, [cloudSync]);

  const openMarketingHome = useCallback(() => {
    setSplashInitialPage(null);
    setShowMarketingHome(true);
  }, []);

  const closeMarketingHome = useCallback(() => {
    setShowMarketingHome(false);
  }, []);

  const [tourTarget, setTourTarget] = useState<string | null>(null);
  const [focusAction, setFocusAction] = useState<FetyActionTarget | null>(null);
  const analysis = useMemo(() => analyzeStore(store), [store]);
  const assessment = useMemo(() => assessFinancialNeeds(store), [store]);
  const tourSteps = useMemo(() => buildPersonalizedTour(store, analysis), [store, analysis]);

  const applyFetyAction = useCallback((action: FetyActionTarget) => {
    setFocusAction(action);
    setPage(pageForAction(action));
    if (action.type === "calendar") setTourTarget("home-calendar");
    else if (action.type === "transactions" || action.type === "spending") setTourTarget("transactions");
    else if (action.type === "goals") setTourTarget(action.goalId ? `goal-${action.goalId}` : null);
    else if (action.type === "bills") setTourTarget("budget-bills");
    else if (action.type === "budget") setTourTarget(action.categoryId ? `budget-category-${action.categoryId}` : "budget-summary");
    else setTourTarget(null);
  }, []);

  useEffect(() => {
    if (!tourTarget) return;
    const id = window.setTimeout(() => {
      const el = document.querySelector(`[data-tour-id="${tourTarget}"]`);
      if (el instanceof HTMLElement) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    return () => window.clearTimeout(id);
  }, [tourTarget, page]);

  useEffect(() => {
    if (!exploreLimitToast) return;
    const id = window.setTimeout(() => dismissExploreLimitToast(), 5200);
    return () => window.clearTimeout(id);
  }, [exploreLimitToast, dismissExploreLimitToast]);
  const pinned = store.pinnedWidgets;
  const navDate = formatNavDate();

  const pageTitle = useMemo(() => {
    if (page === "dashboard") return PAGE_META.dashboard.title;
    return PAGE_META[page].title;
  }, [page]);

  const renderView = () => {
    switch (page) {
      case "budget":
        return (
          <BudgetManageView
            categories={summary.categoriesWithSpent}
            bills={store.bills}
            incomeStreams={store.incomeStreams ?? []}
            recurringTransactions={store.recurringTransactions ?? []}
            transactions={store.transactions}
            profile={store.profile}
            transactionTypes={transactionTypes}
            viewMode={viewMode}
            highlightCategoryId={focusAction?.type === "budget" ? focusAction.categoryId : undefined}
            highlightBills={focusAction?.type === "bills"}
            highlightTarget={tourTarget}
            onUpdateBudget={updateCategoryBudget}
            onUpdateCategory={updateCategory}
            onAddCategory={addCategory}
            onDeleteCategory={deleteCategory}
            onUpdateBill={updateBill}
            onAddBill={addBill}
            onDeleteBill={deleteBill}
            onUpdateIncomeStream={updateIncomeStream}
            onAddIncomeStream={addIncomeStream}
            onDeleteIncomeStream={deleteIncomeStream}
            onUpdateRecurringTransaction={updateRecurringTransaction}
            onAddRecurringTransaction={addRecurringTransaction}
            onDeleteRecurringTransaction={deleteRecurringTransaction}
            accounts={store.accounts}
            goals={store.goals}
            typeIcons={store.typeIcons}
          />
        );
      case "spending":
        return (
          <div data-tour-id="transactions" className={tourTarget === "transactions" || focusAction?.type === "spending" || focusAction?.type === "transactions" ? "fety-tour-ring" : undefined}>
          <TransactionsManageView
            transactions={store.transactions}
            categories={store.categories}
            bills={store.bills}
            incomeStreams={store.incomeStreams ?? []}
            recurringTransactions={store.recurringTransactions ?? []}
            transactionTypes={transactionTypes}
            accounts={store.accounts}
            goals={store.goals}
            typeIcons={store.typeIcons}
            viewMode={viewMode}
            onAdd={addTransaction}
            onUpdate={updateTransaction}
            onDelete={deleteTransaction}
            onDeleteBulk={deleteTransactionsBulk}
            addTransactionActions={addTransactionActions}
            initialAccountFilter={transactionsAccountFilter}
            earliestDateISO={store.profile.balanceAsOfISO}
            endingBalanceForDate={(iso) => endingBalanceOnDate(store, iso)}
          />
          </div>
        );
      case "goals":
        return (
          <GoalsManageView
            goals={store.goals}
            accounts={store.accounts}
            goalLedgerStore={store}
            viewMode={viewMode}
            highlightGoalId={focusAction?.type === "goals" ? focusAction.goalId : undefined}
            highlightTarget={tourTarget}
            onAdd={addGoal}
            onUpdate={updateGoal}
            onDelete={deleteGoal}
          />
        );
      case "profile":
        return (
          <ProfileSettingsView
            profile={store.profile}
            store={store}
            initialSyncCode={inviteSyncCode}
            onUpdateProfile={updateProfile}
            onReset={resetAll}
            onImportStore={replaceStoreFromCloud}
            onOpenPage={(p) => setPage(p)}
            onSyncInviteConsumed={() => setInviteSyncCode(null)}
            cloudSessionEmail={cloudAuth.user?.email ?? null}
            cloudSyncing={cloudSync.syncing}
            cloudSyncError={cloudSync.syncError}
            cloudLastSyncedAt={cloudSync.lastSyncedAt}
            onCloudSignOut={() => void cloudAuth.signOut()}
            onRestartSetup={() => {
              if (confirm("Clear all data and run setup again? This cannot be undone.")) {
                startFreshSetup();
                setShowSplash(true);
              }
            }}
          />
        );
      case "networth":
        return (
          <NetWorthManageView
            accounts={store.accounts}
            ledgerStore={store}
            onUpdateAccount={updateAccount}
            onAddAccount={addAccount}
            onDeleteAccount={deleteAccount}
            onReconcileAccount={reconcileAccount}
            onOpenTransactionsForAccount={(accountId) => {
              setTransactionsAccountFilter(accountId);
              setPage("spending");
            }}
          />
        );
      default:
        return (
          <DashboardView
            store={store}
            onTipAction={applyFetyAction}
            onAddTransaction={addTransaction}
            addTransactionActions={addTransactionActions}
            onUpdateTransaction={updateTransaction}
            onDeleteTransaction={deleteTransaction}
            onAddCalendarNote={addCalendarNote}
            onUpdateCalendarNote={updateCalendarNote}
            onDeleteCalendarNote={deleteCalendarNote}
            onUpdateProfile={updateProfile}
          />
        );
    }
  };

  if (!store.onboardingCompleted) {
    if (showSplash) {
      return (
        <SplashView
          profile={store.profile}
          onEtsyUnlock={(record) => updateProfile({ etsyLicense: record })}
          deviceSyncEnabled={deviceSyncEnabled}
          initialSyncCode={inviteSyncCode}
          cloudEnabled={cloudAuth.cloudEnabled}
          cloudAuthError={cloudAuth.authError}
          onCloudLogin={cloudAuth.signIn}
          onCloudSignUp={cloudAuth.signUp}
          onCloudSignInWithGoogle={cloudAuth.signInWithGoogle}
          onLoginSuccess={() => void handleCloudLoginSuccess()}
          onSignUp={() => setShowSplash(false)}
          onExplore={() => {
            startExplorePlatform();
            setShowSplash(false);
            setPage("dashboard");
          }}
          onSyncCodeConnected={handleSplashSyncConnected}
          initialPage={splashInitialPage}
          onInitialPageHandled={() => setSplashInitialPage(null)}
        />
      );
    }
    return (
      <OnboardingView
        onFinishSetup={(payload) => {
          completeSetup(payload);
          setPage("dashboard");
        }}
      />
    );
  }

  if (showMarketingHome) {
    return (
      <SplashView
        profile={store.profile}
        onEtsyUnlock={(record) => updateProfile({ etsyLicense: record })}
        deviceSyncEnabled={deviceSyncEnabled}
        initialSyncCode={inviteSyncCode}
        cloudEnabled={cloudAuth.cloudEnabled}
        cloudAuthError={cloudAuth.authError}
        onCloudLogin={cloudAuth.signIn}
        onCloudSignUp={cloudAuth.signUp}
        onCloudSignInWithGoogle={cloudAuth.signInWithGoogle}
        onLoginSuccess={() => void handleCloudLoginSuccess()}
        onSignUp={closeMarketingHome}
        onExplore={() => {
          startExplorePlatform();
          closeMarketingHome();
          setPage("dashboard");
        }}
        onSyncCodeConnected={(result) => {
          handleSplashSyncConnected(result);
          closeMarketingHome();
        }}
        initialPage={splashInitialPage}
        onInitialPageHandled={() => setSplashInitialPage(null)}
        activePlannerOnDevice={!store.exploreMode}
        onBackToDashboard={closeMarketingHome}
      />
    );
  }

  if (page !== "dashboard") {
    liveWidgets = {
      store,
      summary,
      focusDateISO: todayISO(),
      updateTransaction,
      deleteTransaction,
    };
  }

  const mobileData = {
    addTransaction,
    updateTransaction,
    deleteTransaction,
    updateProfile,
    resetAll,
    startFreshSetup,
    addCalendarNote,
    updateCalendarNote,
    deleteCalendarNote,
    undoOffer,
    undoLastChange,
    dismissUndo,
    replaceStoreFromCloud,
    manage: {
      updateCategoryBudget,
      updateCategory,
      addCategory,
      deleteCategory,
      updateBill,
      addBill,
      deleteBill,
      updateIncomeStream,
      addIncomeStream,
      deleteIncomeStream,
      updateRecurringTransaction,
      addRecurringTransaction,
      deleteRecurringTransaction,
      addGoal,
      updateGoal,
      deleteGoal,
      updateAccount,
      addAccount,
      deleteAccount,
      reconcileAccount,
    },
  };

  if (isMobileProduct) {
    return (
      <MobileApp
        store={store}
        summary={summary}
        data={mobileData}
        addTransactionActions={addTransactionActions}
        balanceChart={mobileBalanceChart}
        inviteSyncCode={inviteSyncCode}
        onSyncInviteConsumed={() => setInviteSyncCode(null)}
        cloudSessionEmail={cloudAuth.user?.email ?? null}
        cloudSyncing={cloudSync.syncing}
        cloudSyncError={cloudSync.syncError}
        cloudLastSyncedAt={cloudSync.lastSyncedAt}
        onCloudSignOut={() => void cloudAuth.signOut()}
        onLogoClick={store.exploreMode ? undefined : openMarketingHome}
      />
    );
  }

  return (
    <div className="fety-shell">
      <div className="fety-main-column">
        {store.exploreMode ? (
          <ExploreDemoBar
            onGetStarted={() => setDemoOnboardingScreen("choose")}
            onExitDemo={() => {
              startFreshSetup();
              setShowSplash(true);
            }}
            onGoHome={() => {
              startFreshSetup();
              setShowSplash(true);
            }}
          />
        ) : null}
        <TopNav
          page={page}
          setPage={setPage}
          navDate={navDate}
          profileInitial={((store.profile.displayName ?? "").trim()[0] || "?").toUpperCase()}
          onOpenProfile={() => setPage("profile")}
          onOpenNetWorth={() => setPage("networth")}
          showLogo={!store.exploreMode}
          onLogoClick={store.exploreMode ? undefined : openMarketingHome}
        />

        <AppUpdateBanner />

        <div style={{ flex: 1, display: "flex", overflow: "hidden", minHeight: 0 }}>
          <main className="fety-main-scroll" style={{ flex: 1, overflowY: "auto", padding: "24px 24px 48px", minWidth: 0 }}>
            {page !== "dashboard" && page !== "spending" && page !== "budget" && page !== "goals" ? (
              <div className="fety-page-header" style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20 }}>
                <div className="fety-page-header-text">
                  <h1 style={{ fontSize: 26, fontWeight: 600, color: "var(--ink)", letterSpacing: "-0.02em", lineHeight: 1.2 }}>
                    {pageTitle}
                  </h1>
                  <p style={{ fontSize: 15, color: "var(--ink-2)", marginTop: 4, lineHeight: 1.45 }}>
                    {PAGE_META[page].sub}
                  </p>
                </div>
              </div>
            ) : null}
            {renderView()}
          </main>
        </div>
      </div>
      {store.exploreMode ? (
        <GetStartedOnboardingModal
          screen={demoOnboardingScreen}
          onScreenChange={setDemoOnboardingScreen}
          hideTryDemo
          onGetStarted={() => {
            setDemoOnboardingScreen(null);
            startFreshSetup();
            setShowSplash(false);
          }}
          onLogin={() => {
            setDemoOnboardingScreen(null);
            startFreshSetup();
            setSplashInitialPage("login");
            setShowSplash(true);
          }}
          onExploreDemo={() => setDemoOnboardingScreen(null)}
          syncConnect={
            <>
              <SyncCodeConnect
                configured={deviceSyncEnabled}
                inputId="fety-demo-onboarding-sync"
                submitLabel="Download my planner"
                hideLabel
                className="fety-splash-sync-connect"
                initialCode={inviteSyncCode}
                onSuccess={(result) => {
                  if (result.ok) {
                    setDemoOnboardingScreen(null);
                  }
                  handleSplashSyncConnected(result);
                }}
              />
              {!deviceSyncEnabled && syncSetupHelpMessage() ? (
                <p className="fety-splash-sync-card-warn">{syncSetupHelpMessage()}</p>
              ) : null}
            </>
          }
          licensePanel={
            <SplashEtsyPanel
              profile={store.profile}
              licenseGateEnabled={isLicenseGateEnabled()}
              onUnlock={(record) => updateProfile({ etsyLicense: record })}
              onContinue={() => {
                setDemoOnboardingScreen(null);
                startFreshSetup();
                setShowSplash(false);
              }}
            />
          }
        />
      ) : null}
      {exploreLimitToast ? (
        <div className="fety-explore-limit-toast" role="status">
          <p>{exploreLimitToast}</p>
          <button type="button" className="fety-explore-limit-toast-dismiss" onClick={dismissExploreLimitToast} aria-label="Dismiss">
            ×
          </button>
        </div>
      ) : null}
      {undoOffer ? (
        <UndoToast message={undoOffer.label} onUndo={undoLastChange} onDismiss={dismissUndo} />
      ) : null}
    </div>
  );
}
