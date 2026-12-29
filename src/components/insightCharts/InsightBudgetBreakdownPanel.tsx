import type { InsightBreakdownRow, InsightBudgetPeriod } from "../../lib/insightBudgetBreakdown";
import { formatUsd } from "../../lib/scheduleAmounts";
import { type InsightChartViewMode } from "./InsightChartViewToggle";
import InsightBreakdownToolbar from "./InsightBreakdownToolbar";
import InsightTreemap, {
  type TreemapColumnCount,
  type TreemapLayoutMode,
  type TreemapStackStyle,
} from "./InsightTreemap";

function BreakdownBarList({ slices, barClassName }: { slices: InsightBreakdownRow[]; barClassName: string }) {
  if (slices.length === 0) return null;

  return (
    <ul className="fety-insight-breakdown-list" aria-label="Breakdown">
      {slices.map((s) => {
        const widthPct = Math.min(100, Math.max(0, s.pct));
        return (
          <li key={s.name} className="fety-insight-breakdown-row">
            <div className="fety-insight-breakdown-row-main">
              <span className="fety-insight-breakdown-icon" aria-hidden>
                {s.icon ?? "•"}
              </span>
              <span className="fety-insight-breakdown-name">{s.name}</span>
              <span className="fety-insight-breakdown-value">
                {formatUsd(s.amount)}{" "}
                <span className="fety-insight-breakdown-pct">({s.pct}%)</span>
              </span>
            </div>
            <div className="fety-insight-breakdown-track" aria-hidden>
              <span
                className={`fety-insight-breakdown-fill${barClassName ? ` ${barClassName}` : ""}`}
                style={{ width: `${widthPct}%`, background: s.fill }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function InsightBudgetBreakdownPanel({
  slices,
  period,
  onPeriodChange,
  viewMode,
  onViewModeChange,
  emptyMessage,
  barClassName = "fety-insight-breakdown-fill--spend",
  treemapHeight = 280,
  treemapColumns = 3,
  treemapLayout = "columns",
  treemapStackStyle = "income",
  breakdownKind = "spending",
  showToolbar = true,
  lede,
}: {
  slices: InsightBreakdownRow[];
  period: InsightBudgetPeriod;
  onPeriodChange: (p: InsightBudgetPeriod) => void;
  viewMode: InsightChartViewMode;
  onViewModeChange: (m: InsightChartViewMode) => void;
  emptyMessage: string;
  barClassName?: string;
  treemapHeight?: number;
  treemapColumns?: TreemapColumnCount;
  treemapLayout?: TreemapLayoutMode;
  treemapStackStyle?: TreemapStackStyle;
  breakdownKind?: "income" | "spending";
  showToolbar?: boolean;
  /** Desktop insights: one-line section intro, aligned with the period/view toolbar. */
  lede?: string;
}) {
  const chartView = viewMode === "treemap" ? "treemap" : "bar";
  const treemapSize =
    chartView === "treemap" && treemapLayout === "stack" ? undefined : treemapHeight;
  const percentFootnote =
    breakdownKind === "income"
      ? "% is each item’s share of income in your budget."
      : "% is each item’s share of spending in your budget.";

  const toolbar = showToolbar ? (
    <InsightBreakdownToolbar
      period={period}
      onPeriodChange={onPeriodChange}
      viewMode={viewMode}
      onViewModeChange={onViewModeChange}
    />
  ) : null;

  return (
    <div
      className={`fety-insight-breakdown-panel${lede && showToolbar ? " fety-insight-breakdown-panel--with-lede" : ""}`}
    >
      {lede && showToolbar ? (
        <div className="fety-home-insight-panel-head">
          <p className="fety-home-insight-lede">{lede}</p>
          <div className="fety-insight-breakdown-toolbar">{toolbar}</div>
        </div>
      ) : showToolbar ? (
        <div className="fety-insight-breakdown-toolbar">{toolbar}</div>
      ) : null}

      {slices.length === 0 ? (
        <p className="fety-insight-breakdown-empty">{emptyMessage}</p>
      ) : chartView === "treemap" ? (
        <InsightTreemap
          slices={slices}
          height={treemapSize}
          emptyMessage={emptyMessage}
          columns={treemapColumns}
          layoutMode={treemapLayout}
          stackStyle={treemapStackStyle}
        />
      ) : (
        <BreakdownBarList slices={slices} barClassName={barClassName} />
      )}

      {slices.length > 0 ? (
        <p className="fety-insight-breakdown-footnote">{percentFootnote}</p>
      ) : null}
    </div>
  );
}