import WidgetPeriodFilter from "./WidgetPeriodFilter";

export type BalanceChartMode = "balance" | "cashflow";

const MODE_OPTIONS: { id: BalanceChartMode; label: string }[] = [
  { id: "balance", label: "Balance" },
  { id: "cashflow", label: "Cash flow" },
];

export default function BalanceChartModeToggle({
  mode,
  onModeChange,
  className = "",
  compact = false,
}: {
  mode: BalanceChartMode;
  onModeChange: (mode: BalanceChartMode) => void;
  className?: string;
  compact?: boolean;
}) {
  return (
    <WidgetPeriodFilter
      options={MODE_OPTIONS}
      value={mode}
      onChange={onModeChange}
      ariaLabel="Chart view"
      compact={compact}
      className={className}
    />
  );
}