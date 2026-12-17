export type InsightChartViewMode = "pie" | "bar" | "treemap";

const OPTIONS: { id: InsightChartViewMode; label: string }[] = [
  { id: "pie", label: "Pie" },
  { id: "bar", label: "Bar" },
  { id: "treemap", label: "Map" },
];

export default function InsightChartViewToggle({
  value,
  onChange,
  ariaLabel = "Chart style",
}: {
  value: InsightChartViewMode;
  onChange: (mode: InsightChartViewMode) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="fety-insight-chart-view-toggle" role="group" aria-label={ariaLabel}>
      {OPTIONS.map((opt) => (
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