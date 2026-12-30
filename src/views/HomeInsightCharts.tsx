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
import MobileInsightCollapsibleTile from "../mobile/MobileInsightCollapsibleTile";
import { useMobileSectionCollapse } from "../mobile/useMobileSectionCollapse";
import { type BalanceChartMode } from "../components/BalanceChartModeToggle";
import AffordabilityDashboard from "../components/affordability/AffordabilityDashboard";
import type { FinancialAnalysis } from "../types/analysis";
import type { FinanceSummary, FetyStore, UserProfile } from "../types/fety";
import { type InsightChartViewMode } from "../components/insightCharts/InsightChartViewToggle";
import InsightBudgetBreakdownPanel from "../components/insightCharts/InsightBudgetBreakdownPanel";
import InsightBreakdownToolbar from "../components/insightCharts/InsightBreakdownToolbar";
import WidgetPeriodFilter, { type PeriodOption } from "../components/WidgetPeriodFilter";
import {
  buildIncomeSourceBreakdown,
  buildSpendingBudgetBreakdown,
  type InsightBudgetPeriod,
} from "../lib/insightBudgetBreakdown";
type InsightChartTab = "picture" | "mix" | "power" | "balance";

const DESKTOP_INCOME_LEDE =
  "This insights section shows where money comes in—from income streams and recorded deposits—for the period you select.";
const DESKTOP_SPENDING_LEDE =
  "This insights section shows how spending is allocated across all your budgeted expenses for the period you select.";
const DESKTOP_ACCOUNTS_LEDE =
  "This insights section shows the ending balances and cash flows of the accounts you select for the date range you choose.";

function InsightSectionCard({ children }: { children: ReactNode }) {
  return <article className="fety-insight-section-card">{children}</article>;
}

export default function HomeInsightCharts({
  analysis,
  summary,
  store,
  focusDateISO,
  layout = "tabs",
  balanceChart,
  onUpdateProfile,
}: {
  analysis: FinancialAnalysis;
  summary: FinanceSummary;
  store: FetyStore;
  focusDateISO: string;
  layout?: "tabs" | "tiles";
  balanceChart?: ReactNode;
  onUpdateProfile?: (u: Partial<UserProfile>) => void;
}) {
  const [tab, setTab] = useState<InsightChartTab>(() => (balanceChart ? "balance" : "power"));

  const [incomePeriod, setIncomePeriod] = useState<InsightBudgetPeriod>("monthly");
  const [spendPeriod, setSpendPeriod] = useState<InsightBudgetPeriod>("monthly");
  const [incomeView, setIncomeView] = useState<InsightChartViewMode>("bar");
  const [mixView, setMixView] = useState<InsightChartViewMode>("bar");
  const [balanceChartMode, setBalanceChartMode] = useState<BalanceChartMode>("balance");

  const insightTabOptions = useMemo((): PeriodOption<InsightChartTab>[] => {
    const opts: PeriodOption<InsightChartTab>[] = [
      { id: "power", label: "Affordability" },
      { id: "mix", label: "Spending" },
      { id: "picture", label: "Income" },
    ];
    if (balanceChart) opts.unshift({ id: "balance", label: "Accounts" });
    return opts;
  }, [balanceChart]);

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
    <AffordabilityDashboard
      store={store}
      compact={layout === "tiles"}
      onCashBufferChange={(buffer) => onUpdateProfile?.({ affordabilityCashBuffer: buffer })}
    />
  );

  const balancePanel = balanceChartNode ? (
    <div className="fety-home-insight-panel fety-home-insight-panel--balance fety-home-insight-panel--card-shell">
      <InsightSectionCard>{balanceChartNode}</InsightSectionCard>
    </div>
  ) : null;

  const mobileTileOrder = useMemo(
    () => mobileInsightsSectionOrder(store.profile, { includeAccounts: Boolean(balanceChart) }),
    [store.profile, balanceChart],
  );
  const { isCollapsed: isInsightTileCollapsed, toggleCollapsed: toggleInsightTileCollapsed } =
    useMobileSectionCollapse<MobileInsightsSectionId>();

  const mobileInsightTiles: Record<MobileInsightsSectionId, ReactNode> = {
    accounts: balanceChart ? (
      <MobileInsightCollapsibleTile
        key="accounts"
        title="Accounts"
        titleId="fety-mobile-insight-accounts-title"
        className="fety-mobile-insight-tile--balance"
        expanded={!isInsightTileCollapsed("accounts")}
        onToggle={() => toggleInsightTileCollapsed("accounts")}
      >
        {balancePanel}
      </MobileInsightCollapsibleTile>
    ) : null,
    income: (
      <MobileInsightCollapsibleTile
        key="income"
        title="Income"
        titleId="fety-mobile-insight-income-title"
        expanded={!isInsightTileCollapsed("income")}
        onToggle={() => toggleInsightTileCollapsed("income")}
        headActions={
          <InsightBreakdownToolbar
            className="fety-insight-breakdown-toolbar-pills--compact"
            period={incomePeriod}
            onPeriodChange={setIncomePeriod}
            viewMode={incomeView}
            onViewModeChange={setIncomeView}
          />
        }
      >
        <div className="fety-home-insight-panel fety-home-insight-panel--income fety-home-insight-panel--card-shell">
          <InsightSectionCard>{incomePanel}</InsightSectionCard>
        </div>
      </MobileInsightCollapsibleTile>
    ),
    spending: (
      <MobileInsightCollapsibleTile
        key="spending"
        title="Spending"
        titleId="fety-mobile-insight-mix-title"
        expanded={!isInsightTileCollapsed("spending")}
        onToggle={() => toggleInsightTileCollapsed("spending")}
        headActions={
          <InsightBreakdownToolbar
            className="fety-insight-breakdown-toolbar-pills--compact"
            period={spendPeriod}
            onPeriodChange={setSpendPeriod}
            viewMode={mixView}
            onViewModeChange={setMixView}
          />
        }
      >
        <div className="fety-home-insight-panel fety-home-insight-panel--breakdown fety-home-insight-panel--card-shell">
          <InsightSectionCard>{mixPanel}</InsightSectionCard>
        </div>
      </MobileInsightCollapsibleTile>
    ),
    affordability: (
      <MobileInsightCollapsibleTile
        key="affordability"
        title="Affordability"
        titleId="fety-mobile-insight-afford-title"
        className="fety-mobile-insight-tile--afford"
        expanded={!isInsightTileCollapsed("affordability")}
        onToggle={() => toggleInsightTileCollapsed("affordability")}
      >
        <div className="fety-home-insight-panel fety-home-insight-panel--afford fety-home-insight-panel--card-shell">
          <InsightSectionCard>{powerPanel}</InsightSectionCard>
        </div>
      </MobileInsightCollapsibleTile>
    ),
  };

  const chartsRootClass =
    layout === "tiles" ? "fety-home-insight-charts fety-home-insight-charts--tiles" : "fety-home-insight-charts";

  if (layout === "tiles") {
    return (
      <div className={chartsRootClass}>
        {mobileTileOrder.map((id) => mobileInsightTiles[id]).filter(Boolean)}
      </div>
    );
  }

  return (
    <div className={chartsRootClass}>
      <WidgetPeriodFilter
        variant="tab"
        className="fety-home-insight-section-tabs"
        options={insightTabOptions}
        value={tab}
        onChange={setTab}
        ariaLabel="Insight sections"
        getTabId={(id) => `fety-home-insight-tab-${id}`}
        getTabControls={(id) => `fety-home-insight-panel-${id}`}
      />

      {tab === "picture" ? (
        <div
          id="fety-home-insight-panel-picture"
          className="fety-home-insight-panel fety-home-insight-panel--income fety-home-insight-panel--with-toolbar-head fety-home-insight-panel--card-shell"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-picture"
        >
          <InsightSectionCard>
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
          </InsightSectionCard>
        </div>
      ) : null}

      {tab === "mix" ? (
        <div
          id="fety-home-insight-panel-mix"
          className="fety-home-insight-panel fety-home-insight-panel--breakdown fety-home-insight-panel--with-toolbar-head fety-home-insight-panel--card-shell"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-mix"
        >
          <InsightSectionCard>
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
          </InsightSectionCard>
        </div>
      ) : null}

      {tab === "power" ? (
        <div
          id="fety-home-insight-panel-power"
          className="fety-home-insight-panel fety-home-insight-panel--afford fety-home-insight-panel--card-shell"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-power"
        >
          <InsightSectionCard>{powerPanel}</InsightSectionCard>
        </div>
      ) : null}

      {tab === "balance" && balanceChartNode ? (
        <div
          id="fety-home-insight-panel-balance"
          className="fety-home-insight-panel fety-home-insight-panel--balance fety-home-insight-panel--card-shell"
          role="tabpanel"
          aria-labelledby="fety-home-insight-tab-balance"
        >
          <InsightSectionCard>{balanceChartNode}</InsightSectionCard>
        </div>
      ) : null}
    </div>
  );
}
