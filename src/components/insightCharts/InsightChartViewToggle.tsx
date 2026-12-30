import WidgetPeriodFilter from "../WidgetPeriodFilter";

export type InsightChartViewMode = "pie" | "bar" | "treemap";

const DEFAULT_OPTIONS: { id: InsightChartViewMode; label: string }[] = [
  { id: "pie", label: "Pie" },
  { id: "bar", label: "Bar" },
  { id: "treemap", label: "Map" },
];

const OPTION_LABELS: Record<InsightChartViewMode, string> = {
  pie: "Pie",
  bar: "Bar",
  treemap: "Map",
};

export default function InsightChartViewToggle({
  value,
  onChange,
  ariaLabel = "Chart style",
  options,
  compact = false,
}: {
  value: InsightChartViewMode;
  onChange: (mode: InsightChartViewMode) => void;
  ariaLabel?: string;
  options?: InsightChartViewMode[];
  compact?: boolean;
}) {
  const list =
    options?.map((id) => ({ id, label: OPTION_LABELS[id] })) ?? DEFAULT_OPTIONS;

  return (
    <WidgetPeriodFilter
      options={list}
      value={value}
      onChange={onChange}
      ariaLabel={ariaLabel}
      compact={compact}
    />
  );
}