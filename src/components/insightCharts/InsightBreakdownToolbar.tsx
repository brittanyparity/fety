import type { InsightBudgetPeriod } from "../../lib/insightBudgetBreakdown";
import WidgetPeriodFilter from "../WidgetPeriodFilter";
import InsightChartViewToggle, { type InsightChartViewMode } from "./InsightChartViewToggle";

const PERIOD_OPTIONS: {
  id: InsightBudgetPeriod;
  label: string;
  buttonAriaLabel: string;
}[] = [
  { id: "monthly", label: "MTH", buttonAriaLabel: "Monthly" },
  { id: "quarterly", label: "QT", buttonAriaLabel: "Quarterly" },
  { id: "yearly", label: "YR", buttonAriaLabel: "Yearly" },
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
      <WidgetPeriodFilter
        options={PERIOD_OPTIONS}
        value={period}
        onChange={onPeriodChange}
        ariaLabel="Budget period"
        compact={className.includes("compact")}
      />
      <InsightChartViewToggle
        value={viewMode}
        onChange={onViewModeChange}
        ariaLabel="Chart style"
        options={VIEW_OPTIONS}
        compact={className.includes("compact")}
      />
    </div>
  );
}