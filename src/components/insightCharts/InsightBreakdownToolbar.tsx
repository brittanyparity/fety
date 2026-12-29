import type { InsightBudgetPeriod } from "../../lib/insightBudgetBreakdown";
import InsightChartViewToggle, { type InsightChartViewMode } from "./InsightChartViewToggle";

const PERIOD_OPTIONS: { id: InsightBudgetPeriod; label: string; ariaLabel: string }[] = [
  { id: "monthly", label: "MTH", ariaLabel: "Monthly" },
  { id: "quarterly", label: "QT", ariaLabel: "Quarterly" },
  { id: "yearly", label: "YR", ariaLabel: "Yearly" },
];

const VIEW_OPTIONS: InsightChartViewMode[] = ["bar", "treemap"];

export default function InsightBreakdownToolbar({
  period,
  onPeriodChange,
  viewMode,
  onViewModeChange,
  className = "",
}: {
  period: InsightBudgetPeriod;
  onPeriodChange: (p: InsightBudgetPeriod) => void;
  viewMode: InsightChartViewMode;
  onViewModeChange: (m: InsightChartViewMode) => void;
  className?: string;
}) {
  return (
    <div className={`fety-insight-breakdown-toolbar-pills${className ? ` ${className}` : ""}`}>
      <div className="fety-insight-breakdown-period" role="group" aria-label="Budget period">
        {PERIOD_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`fety-insight-breakdown-period-btn${period === opt.id ? " fety-insight-breakdown-period-btn--active" : ""}`}
            aria-pressed={period === opt.id}
            aria-label={opt.ariaLabel}
            onClick={() => onPeriodChange(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <InsightChartViewToggle
        value={viewMode}
        onChange={onViewModeChange}
        ariaLabel="Chart style"
        options={VIEW_OPTIONS}
      />
    </div>
  );
}