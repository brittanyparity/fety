import {
  cloneElement,
  isValidElement,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  mobileInsightsSectionOrder,
  type MobileInsightsSectionId,
} from "../lib/mobileSectionOrder";
import { type BalanceChartMode } from "../components/BalanceChartModeToggle";
import WidgetPeriodFilter from "../components/WidgetPeriodFilter";
import { formatDisplayDate } from "../lib/fetyCalculations";
import {
  computeSpendingMixInsight,
  goalsContributionForPeriod,
  spendingMixPeriodLabel,
  spendingPowerBalanceBar,
  type SpendingMixPeriod,
} from "../lib/spendingMixInsight";
import type { FinancialAnalysis } from "../types/analysis";
import type { FinanceSummary, FetyStore } from "../types/fety";
import { formatUsd } from "../lib/scheduleAmounts";
import { type InsightChartViewMode } from "../components/insightCharts/InsightChartViewToggle";
import InsightBudgetBreakdownPanel from "../components/insightCharts/InsightBudgetBreakdownPanel";
import InsightBreakdownToolbar from "../components/insightCharts/InsightBreakdownToolbar";
import InsightShareBars from "../components/insightCharts/InsightShareBars";
import {
  buildIncomeSourceBreakdown,
  buildSpendingBudgetBreakdown,
  type InsightBudgetPeriod,
} from "../lib/insightBudgetBreakdown";
import type { CategoryMixSlice } from "./InsightsBriefing";

type InsightChartTab = "picture" | "mix" | "power" | "balance";

const DESKTOP_INCOME_LEDE =
  "This insights section shows where money comes in—from income streams and recorded deposits—for the period you select.";
const DESKTOP_SPENDING_LEDE =
  "This insights section shows how spending is allocated across all your budgeted expenses for the period you select.";
const DESKTOP_ACCOUNTS_LEDE =
  "This insights section shows the ending balances and cash flows of the accounts you select for the date range you choose.";

const POWER_PERIOD_OPTIONS: { id: SpendingMixPeriod; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
];

function SpendingPowerPanel({
  analysis,
  summary,
  store,
  focusDateISO,
}: {
  analysis: FinancialAnalysis;
  summary: FinanceSummary;
  store: FetyStore;
  focusDateISO: string;
}) {
  const [period, setPeriod] = useState<SpendingMixPeriod>("weekly");
  const ref = useMemo(() => new Date(`${focusDateISO}T12:00:00`), [focusDateISO]);
  const insight = useMemo(
    () => computeSpendingMixInsight(analysis, summary, ref, period),
    [analysis, summary, ref, period],
  );
  const periodWord = spendingMixPeriodLabel(period);
  const goalsPeriodAmount = useMemo(
    () => goalsContributionForPeriod(store, period),
    [store, period],
  );
  const balanceBar = spendingPowerBalanceBar(insight, analysis.regularObligations, goalsPeriodAmount);
  const showPowerBar =
    balanceBar.balance > 0 ||
    balanceBar.spendingPowerAmount > 0.005 ||
    balanceBar.budgetedExpenses > 0.005 ||
    balanceBar.goalsAmount > 0.005;
  const dayLabel = formatDisplayDate(focusDateISO);

  const affordBarSlices = useMemo((): CategoryMixSlice[] => {
    if (!showPowerBar) return [];
    const rows: CategoryMixSlice[] = [
      {
        name: "Fixed budget items",
        amount: balanceBar.budgetedExpenses,
        pct: Math.round(balanceBar.budgetedPct),
        fill: "#4a4a4a",
      },
      {
        name: "Goals",
        amount: balanceBar.goalsAmount,
        pct: Math.round(balanceBar.goalsPct),
        fill: "#7B63E8",
      },
      {
        name: `Safe to spend / ${periodWord}`,
        amount: balanceBar.spendingPowerAmount,
        pct: Math.round(balanceBar.powerPct),
        fill: "#2E8F66",
      },
    ];
    if (balanceBar.remainder > 0.005) {
      rows.push({
        name: "Unallocated",
        amount: balanceBar.remainder,
        pct: Math.round(balanceBar.remainderPct),
        fill: "#c8c8c8",
      });
    }
    return rows.filter((r) => r.amount > 0.005);
  }, [balanceBar, periodWord, showPowerBar]);

  return (
    <div className="fety-home-spending-mix">
      <div className="fety-home-spending-mix-head">
        <p className="fety-home-spending-mix-explainer">
          <strong>{formatUsd(insight.periodPower)}</strong> per {periodWord} is what you can spend while keeping
          calendar balance above zero — using ending balance on <strong>{dayLabel}</strong>, fixed budget items, flexible
          caps, and goals.
        </p>
        <WidgetPeriodFilter
          options={POWER_PERIOD_OPTIONS}
          value={period}
          onChange={setPeriod}
          ariaLabel="Affordability period"
        />
      </div>

      <div className="fety-home-spending-mix-hero">
        <p className="fety-home-spending-mix-amount">{formatUsd(insight.periodPower)}</p>
        <p className="fety-home-spending-mix-hero-label">Affordability per {periodWord}</p>
      </div>

      <div className="fety-home-spending-power-balance">
        {showPowerBar ? (
          <InsightShareBars
            slices={affordBarSlices}
            barClassName="fety-insight-share-bars-fill--afford"
            emptyMessage="Add income, bills, or budgets to see affordability."
          />
        ) : (
          <p className="fety-home-insight-lede">Add income, bills, or a starting balance to project affordability.</p>
        )}
      </div>
    </div>
  );
}

export default function HomeInsightCharts({
  analysis,
  summary,
  store,
  focusDateISO,
  layout = "tabs",
  balanceChart,
}: {
  analysis: FinancialAnalysis;
  summary: FinanceSummary;
  store: FetyStore;
  focusDateISO: string;
  layout?: "tabs" | "tiles";
  balanceChart?: ReactNode;
}) {
  const [tab, setTab] = useState<InsightChartTab>("picture");
  const [incomePeriod, setIncomePeriod] = useState<InsightBudgetPeriod>("monthly");
  const [spendPeriod, setSpendPeriod] = useState<InsightBudgetPeriod>("monthly");
  const [incomeView, setIncomeView] = useState<InsightChartViewMode>("bar");
  const [mixView, setMixView] = useState<InsightChartViewMode>("bar");
  const [balanceChartMode, setBalanceChartMode] = useState<BalanceChartMode>("balance");

  const balanceChartNode = useMemo(() => {
    if (!balanceChart || !isValidElement(balanceChart)) return balanceChart;
    const tileLayout = layout === "tiles";
    return cloneElement(balanceChart as ReactElement, {
      chartMode: balanceChartMode,
      onChartModeChange: setBalanceChartMode,
      headVariant: tileLayout ? "insight-tile" : "default",
      hideModeToggle: false,
      insightPanelHead: !tileLayout,
      insightPanelLede: tileLayout ? undefined : DESKTOP_ACCOUNTS_LEDE,
    });
  }, [balanceChart, balanceChartMode, layout]);

  const incomeSlices = useMemo(
    () => buildIncomeSourceBreakdown(store, incomePeriod, focusDateISO),
    [store, incomePeriod, focusDateISO],
  );

  const spendingSlices = useMemo(
    () => buildSpendingBudgetBreakdown(store, analysis, spendPeriod, focusDateISO),
    [store, analysis, spendPeriod, focusDateISO],
  );

  const incomePanel = (
    <InsightBudgetBreakdownPanel
      slices={incomeSlices}
      period={incomePeriod}
      onPeriodChange={setIncomePeriod}
      viewMode={incomeView}
      onViewModeChange={setIncomeView}
      emptyMessage="Add income streams on the Budget page to see sources here."
      barClassName="fety-insight-breakdown-fill--income"
      treemapHeight={layout === "tiles" ? 260 : 300}
      treemapLayout={layout === "tiles" ? "stack" : "columns"}
      treemapStackStyle="income"
      breakdownKind="income"
      showToolbar={false}
    />
  );

  const mixPanel = (
    <InsightBudgetBreakdownPanel
      slices={spendingSlices}
      period={spendPeriod}
      onPeriodChange={setSpendPeriod}
      viewMode={mixView}
      onViewModeChange={setMixView}
      emptyMessage="Add bills, flexible categories, or goals on the Budget page to see allocation."
      barClassName="fety-insight-breakdown-fill--spend"
      treemapHeight={layout === "tiles" ? 260 : 300}
      treemapColumns={4}
      treemapLayout={layout === "tiles" ? "stack" : "columns"}
      treemapStackStyle="spending"
      breakdownKind="spending"
      showToolbar={false}
    />
  );

  const powerPanel = (
    <SpendingPowerPanel analysis={analysis} summary={summary} store={store} focusDateISO={focusDateISO} />
  );

  const balancePanel = balanceChartNode ? (
    <div className="fety-home-insight-panel fety-home-insight-panel--balance">{balanceChartNode}</div>
  ) : null;

  const mobileTileOrder = useMemo(
    () => mobileInsightsSectionOrder(store.profile, { includeAccounts: Boolean(balanceChart) }),
    [store.profile, balanceChart],
  );

  const mobileInsightTiles: Record<MobileInsightsSectionId, ReactNode> = {
    accounts: balanceChart ? (
      <section
        key="accounts"
        className="fety-mobile-insight-tile fety-mobile-insight-tile--balance"
        aria-labelledby="fety-mobile-insight-accounts-title"
      >
        <h2 id="fety-mobile-insight-accounts-title" className="fety-mobile-insight-tile-title">
          Accounts
        </h2>
        {balancePanel}
      </section>
    ) : null,
    income: (
      <section key="income" className="fety-mobile-insight-tile" aria-labelledby="fety-mobile-insight-income-title">
        <div className="fety-mobile-insight-tile-head">
          <h2 id="fety-mobile-insight-income-title" className="fety-mobile-insight-tile-title">
            Income
          </h2>
          <InsightBreakdownToolbar
            className="fety-insight-breakdown-toolbar-pills--compact"
            period={incomePeriod}
            onPeriodChange={setIncomePeriod}
            viewMode={incomeView}
            onViewModeChange={setIncomeView}
          />
        </div>
        <div className="fety-home-insight-panel fety-home-insight-panel--income">{incomePanel}</div>
      </section>
    ),
    spending: (
      <section key="spending" className="fety-mobile-insight-tile" aria-labelledby="fety-mobile-insight-mix-title">
        <div className="fety-mobile-insight-tile-head">
          <h2 id="fety-mobile-insight-mix-title" className="fety-mobile-insight-tile-title">
            Spending
          </h2>
          <InsightBreakdownToolbar
            className="fety-insight-breakdown-toolbar-pills--compact"
            period={spendPeriod}
            onPeriodChange={setSpendPeriod}
            viewMode={mixView}
            onViewModeChange={setMixView}
          />
        </div>
        <div className="fety-home-insight-panel fety-home-insight-panel--breakdown">{mixPanel}</div>
      </section>
    ),
    affordability: (
      <section key="affordability" className="fety-mobile-insight-tile" aria-labelledby="fety-mobile-insight-power-title">
        <h2 id="fety-mobile-insight-power-title" className="fety-mobile-insight-tile-title">
          Affordability
        </h2>
        <div className="fety-home-insight-panel fety-home-insight-panel--vcenter">{powerPanel}</div>
      </section>
    ),
  };

  if (layout === "tiles") {
    return (
      <div className="fety-home-insight-charts fety-home-insight-charts--tiles">
        {mobileTileOrder.map((id) => mobileInsightTiles[id]).filter(Boolean)}
      </div>
    );
  }

  return (
    <div className="fety-home-insight-charts">
      <div className="fety-home-insight-tabs" role="tablist" aria-label="Insight sections">
        <button
          type="button"
          role="tab"
          id="fety-home-insight-tab-picture"
          aria-selected={tab === "picture"}
          aria-controls="fety-home-insight-panel-picture"
          className={`fety-home-insight-tab${tab === "picture" ? " fety-home-insight-tab-active" : ""}`}
          onClick={() => setTab("picture")}
        >
          Income
        </button>
        <button
          type="button"
          role="tab"
          id="fety-home-insight-tab-mix"
          aria-selected={tab === "mix"}
          aria-controls="fety-home-insight-panel-mix"
          className={`fety-home-insight-tab${tab === "mix" ? " fety-home-insight-tab-active" : ""}`}
          onClick={() => setTab("mix")}
        >
          Spending
        </button>
        <button
          type="button"
          role="tab"
          id="fety-home-insight-tab-power"
          aria-selected={tab === "power"}
          aria-controls="fety-home-insight-panel-power"
          className={`fety-home-insight-tab${tab === "power" ? " fety-home-insight-tab-active" : ""}`}
          onClick={() => setTab("power")}
        >
          Affordability
        </button>
        {balanceChart ? (
          <button
            type="button"
            role="tab"
            id="fety-home-insight-tab-balance"
            aria-selected={tab === "balance"}
            aria-controls="fety-home-insight-panel-balance"
            className={`fety-home-insight-tab${tab === "balance" ? " fety-home-insight-tab-active" : ""}`}
            onClick={() => setTab("balance")}
          >
            Accounts
          </button>
        ) : null}
      </div>

      {tab === "picture" ? (
        <div
          id="fety-home-insight-panel-picture"
          className="fety-home-insight-panel fety-home-insight-panel--income fety-home-insight-panel--with-toolbar-head"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-picture"
        >
          <div className="fety-home-insight-panel-head">
            <p className="fety-home-insight-lede">{DESKTOP_INCOME_LEDE}</p>
            <InsightBreakdownToolbar
              period={incomePeriod}
              onPeriodChange={setIncomePeriod}
              viewMode={incomeView}
              onViewModeChange={setIncomeView}
            />
          </div>
          {incomePanel}
        </div>
      ) : null}

      {tab === "mix" ? (
        <div
          id="fety-home-insight-panel-mix"
          className="fety-home-insight-panel fety-home-insight-panel--breakdown fety-home-insight-panel--with-toolbar-head"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-mix"
        >
          <div className="fety-home-insight-panel-head">
            <p className="fety-home-insight-lede">{DESKTOP_SPENDING_LEDE}</p>
            <InsightBreakdownToolbar
              period={spendPeriod}
              onPeriodChange={setSpendPeriod}
              viewMode={mixView}
              onViewModeChange={setMixView}
            />
          </div>
          {mixPanel}
        </div>
      ) : null}

      {tab === "power" ? (
        <div
          id="fety-home-insight-panel-power"
          className="fety-home-insight-panel fety-home-insight-panel--vcenter"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-power"
        >
          {powerPanel}
        </div>
      ) : null}

      {tab === "balance" && balanceChartNode ? (
        <div
          id="fety-home-insight-panel-balance"
          className="fety-home-insight-panel fety-home-insight-panel--balance"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-balance"
        >
          {balanceChartNode}
        </div>
      ) : null}
    </div>
  );
}
