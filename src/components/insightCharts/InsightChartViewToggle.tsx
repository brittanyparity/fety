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
}: {
  value: InsightChartViewMode;
  onChange: (mode: InsightChartViewMode) => void;
  ariaLabel?: string;
  options?: InsightChartViewMode[];
}) {
  const list =
    options?.map((id) => ({ id, label: OPTION_LABELS[id] })) ?? DEFAULT_OPTIONS;

  return (
    <div className="fety-insight-chart-view-toggle" role="group" aria-label={ariaLabel}>
      {list.map((opt) => (
        <button
          key={opt.id}
          type="button"
          className={`fety-insight-chart-view-btn${value === opt.id ? " fety-insight-chart-view-btn--active" : ""}`}
          aria-pressed={value === opt.id}
          onClick={() => onChange(opt.id)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}