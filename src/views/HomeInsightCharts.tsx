import { useMemo, useState, type ReactNode, type ReactElement } from "react";
import WidgetPeriodFilter from "../components/WidgetPeriodFilter";
import { categoryActualSpendBetween, formatDisplayDate, ledgerCashFlowsBetween } from "../lib/fetyCalculations";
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
import InsightChartViewToggle, { type InsightChartViewMode } from "../components/insightCharts/InsightChartViewToggle";
import InsightShareBars from "../components/insightCharts/InsightShareBars";
import InsightTreemap from "../components/insightCharts/InsightTreemap";
import {
  CategoryMixChart,
  IncomeAllocationChart,
  actualSpendMixSlices,
  categoryMixPieData,
  incomeAllocationSlices,
  type CategoryMixSlice,
} from "./InsightsBriefing";

type InsightChartTab = "picture" | "mix" | "power" | "balance";

const POWER_PERIOD_OPTIONS: { id: SpendingMixPeriod; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
];

function incomeMixSlices(analysis: FinancialAnalysis): CategoryMixSlice[] {
  const income = Math.max(0, analysis.expectedMonthlyIncome);
  if (income <= 0) return [];
  return incomeAllocationSlices(analysis).map((s) => ({
    name: s.name,
    amount: s.amount,
    pct: income > 0 ? Math.round((s.amount / income) * 100) : 0,
    fill: s.fill,
  }));
}

function InsightSliceVisual({
  mode,
  slices,
  pie,
  emptyMessage,
  barClassName = "fety-insight-share-bars-fill--spend",
  treemapHeight = 200,
}: {
  mode: InsightChartViewMode;
  slices: CategoryMixSlice[];
  pie: ReactElement | null;
  emptyMessage: string;
  barClassName?: string;
  treemapHeight?: number;
}) {
  if (mode === "pie") return <>{pie}</>;
  if (mode === "bar") {
    return <InsightShareBars slices={slices} emptyMessage={emptyMessage} barClassName={barClassName} />;
  }
  return <InsightTreemap slices={slices} emptyMessage={emptyMessage} height={treemapHeight} />;
}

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

function formatInsightsRangeLabel(startISO: string, endISO: string): string {
  if (startISO === endISO) return formatDisplayDate(startISO);
  const start = new Date(`${startISO}T12:00:00`);
  const end = new Date(`${endISO}T12:00:00`);
  const sameYear = start.getFullYear() === end.getFullYear();
  const a = start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
  const b = end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return `${a} – ${b}`;
}

export default function HomeInsightCharts({
  analysis,
  summary,
  store,
  focusDateISO,
  rangeStartISO,
  rangeEndISO,
  layout = "tabs",
  balanceChart,
}: {
  analysis: FinancialAnalysis;
  summary: FinanceSummary;
  store: FetyStore;
  focusDateISO: string;
  rangeStartISO?: string;
  rangeEndISO?: string;
  layout?: "tabs" | "tiles";
  balanceChart?: ReactNode;
}) {
  const [tab, setTab] = useState<InsightChartTab>("picture");
  const [incomeView, setIncomeView] = useState<InsightChartViewMode>("pie");
  const [mixView, setMixView] = useState<InsightChartViewMode>(layout === "tiles" ? "bar" : "pie");
  const rangeStart = rangeStartISO ?? focusDateISO;
  const rangeEnd = rangeEndISO ?? focusDateISO;
  const rangeMode = rangeStart !== rangeEnd;
  const periodLabel = rangeMode ? formatInsightsRangeLabel(rangeStart, rangeEnd) : formatDisplayDate(focusDateISO);

  const mixLegend = useMemo(() => {
    if (rangeMode) {
      return actualSpendMixSlices(categoryActualSpendBetween(store, rangeStart, rangeEnd));
    }
    return categoryMixPieData(analysis);
  }, [analysis, rangeMode, rangeStart, rangeEnd, store]);

  const rangeFlows = useMemo(
    () => (rangeMode ? ledgerCashFlowsBetween(store, rangeStart, rangeEnd) : null),
    [rangeMode, rangeStart, rangeEnd, store],
  );

  const empty = analysis.missing.income && analysis.missing.obligations && analysis.missing.flexible;
  const dayLabel = formatDisplayDate(focusDateISO);

  const goalsMonthly = analysis.goalsMonthlyContributions;
  const incomeAvailable = Math.max(
    0,
    analysis.expectedMonthlyIncome - analysis.regularObligations - goalsMonthly,
  );

  const pictureLede = empty
    ? "Add income or fixed budget items to see your allocation."
    : rangeMode && rangeFlows
      ? `${periodLabel}: ${formatUsd(rangeFlows.inflows)} in · ${formatUsd(rangeFlows.outflows)} out · ${formatUsd(summary.balance)} ending balance.`
      : `As of ${dayLabel}: ${formatUsd(analysis.expectedMonthlyIncome)} income · ${formatUsd(analysis.regularObligations)} fixed items${goalsMonthly > 0 ? ` · ${formatUsd(goalsMonthly)} goals` : ""}.`;

  const incomeSlices = useMemo(() => {
    if (rangeMode && rangeFlows) {
      const total = rangeFlows.inflows + rangeFlows.outflows;
      if (total <= 0) return [];
      return [
        { name: "Money in", amount: rangeFlows.inflows, pct: Math.round((rangeFlows.inflows / total) * 100), fill: "#2E8F66" },
        { name: "Money out", amount: rangeFlows.outflows, pct: Math.round((rangeFlows.outflows / total) * 100), fill: "#D14A34" },
      ].filter((s) => s.amount > 0.005);
    }
    return incomeMixSlices(analysis);
  }, [analysis, rangeFlows, rangeMode]);

  const mixBudgetTotal = useMemo(
    () => mixLegend.reduce((s, d) => s + d.amount, 0),
    [mixLegend],
  );
  const mixLede =
    mixLegend.length === 0
      ? rangeMode
        ? "No flexible budget spending in this period."
        : "Add flexible budget caps to see the split."
      : rangeMode
        ? `${periodLabel}: ${formatUsd(mixBudgetTotal)} across ${mixLegend.length} flexible items.`
        : `${formatUsd(mixBudgetTotal)} / month across ${mixLegend.length} flexible budget items.`;

  const incomePanel = (
    <div className="fety-home-insight-split">
      <div className="fety-home-insight-copy">
        <p className="fety-home-insight-lede">{pictureLede}</p>
        <dl className="fety-analysis-stats fety-analysis-stats--compact fety-analysis-stats--picture-grid">
          <div>
            <dt>{rangeMode ? "Money in" : "Income"}</dt>
            <dd>{formatUsd(rangeMode && rangeFlows ? rangeFlows.inflows : analysis.expectedMonthlyIncome)}</dd>
          </div>
          <div>
            <dt>{rangeMode ? "Money out" : "Expenses"}</dt>
            <dd>{formatUsd(rangeMode && rangeFlows ? rangeFlows.outflows : analysis.regularObligations)}</dd>
          </div>
          <div>
            <dt>Goals</dt>
            <dd>{formatUsd(goalsMonthly)}</dd>
          </div>
          <div>
            <dt>Available</dt>
            <dd>{formatUsd(incomeAvailable)}</dd>
          </div>
        </dl>
      </div>
      <div className="fety-home-insight-visual fety-home-insight-visual--stack">
        <InsightChartViewToggle value={incomeView} onChange={setIncomeView} ariaLabel="Income chart style" />
        <InsightSliceVisual
          mode={incomeView}
          slices={incomeSlices}
          pie={
            rangeMode && rangeFlows ? (
              <InsightShareBars slices={incomeSlices} barClassName="fety-insight-share-bars-fill--income" />
            ) : (
              <IncomeAllocationChart analysis={analysis} size={layout === "tiles" ? 160 : 180} />
            )
          }
          emptyMessage="Add income or fixed items to see allocation."
          barClassName="fety-insight-share-bars-fill--income"
          treemapHeight={layout === "tiles" ? 180 : 200}
        />
      </div>
    </div>
  );

  const mixPanel = (
    <div className="fety-home-insight-split">
      <div className="fety-home-insight-copy">
        <p className="fety-home-insight-lede">{mixLede}</p>
        {mixView === "pie" && layout !== "tiles" ? (
          <ul className="fety-analysis-legend fety-analysis-legend--compact fety-analysis-legend--two-col">
            {mixLegend.slice(0, 6).map((d) => (
              <li key={d.name}>
                <span className="fety-analysis-swatch" style={{ background: d.fill }} />
                <span>{d.name}</span>
                <strong>
                  {d.pct}% · {formatUsd(d.amount)}
                </strong>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="fety-home-insight-visual fety-home-insight-visual--center fety-home-insight-visual--stack">
        <InsightChartViewToggle value={mixView} onChange={setMixView} ariaLabel="Spending chart style" />
        <InsightSliceVisual
          mode={mixView}
          slices={mixLegend}
          pie={
            <CategoryMixChart
              analysis={rangeMode ? undefined : analysis}
              slices={rangeMode ? mixLegend : undefined}
              size={layout === "tiles" ? 168 : 200}
              emptyMessage={rangeMode ? "No spending in this period." : "Add flexible budget items to see the split."}
            />
          }
          emptyMessage={rangeMode ? "No spending in this period." : "Add flexible budget items to see the split."}
          barClassName="fety-insight-share-bars-fill--spend"
          treemapHeight={layout === "tiles" ? 190 : 210}
        />
      </div>
    </div>
  );

  const powerPanel = (
    <SpendingPowerPanel analysis={analysis} summary={summary} store={store} focusDateISO={focusDateISO} />
  );

  const balancePanel = balanceChart ? (
    <div className="fety-home-insight-panel fety-home-insight-panel--balance">{balanceChart}</div>
  ) : null;

  if (layout === "tiles") {
    return (
      <div className="fety-home-insight-charts fety-home-insight-charts--tiles">
        {balanceChart ? (
          <section className="fety-mobile-insight-tile" aria-labelledby="fety-mobile-insight-balance-title">
            <h2 id="fety-mobile-insight-balance-title" className="fety-mobile-insight-tile-title">
              Balance
            </h2>
            {balancePanel}
          </section>
        ) : null}
        <section className="fety-mobile-insight-tile" aria-labelledby="fety-mobile-insight-income-title">
          <h2 id="fety-mobile-insight-income-title" className="fety-mobile-insight-tile-title">
            Income
          </h2>
          <div className="fety-home-insight-panel fety-home-insight-panel--vcenter">{incomePanel}</div>
        </section>
        <section className="fety-mobile-insight-tile" aria-labelledby="fety-mobile-insight-mix-title">
          <h2 id="fety-mobile-insight-mix-title" className="fety-mobile-insight-tile-title">
            Spending
          </h2>
          <div className="fety-home-insight-panel fety-home-insight-panel--vcenter">{mixPanel}</div>
        </section>
        <section className="fety-mobile-insight-tile" aria-labelledby="fety-mobile-insight-power-title">
          <h2 id="fety-mobile-insight-power-title" className="fety-mobile-insight-tile-title">
            Affordability
          </h2>
          <div className="fety-home-insight-panel fety-home-insight-panel--vcenter">{powerPanel}</div>
        </section>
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
            Balance
          </button>
        ) : null}
      </div>

      {tab === "picture" ? (
        <div
          id="fety-home-insight-panel-picture"
          className="fety-home-insight-panel fety-home-insight-panel--vcenter"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-picture"
        >
          {incomePanel}
        </div>
      ) : null}

      {tab === "mix" ? (
        <div
          id="fety-home-insight-panel-mix"
          className="fety-home-insight-panel fety-home-insight-panel--vcenter"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-mix"
        >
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

      {tab === "balance" && balanceChart ? (
        <div
          id="fety-home-insight-panel-balance"
          className="fety-home-insight-panel fety-home-insight-panel--balance"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-balance"
        >
          {balanceChart}
        </div>
      ) : null}
    </div>
  );
}
