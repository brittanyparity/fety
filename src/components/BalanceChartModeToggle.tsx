export type BalanceChartMode = "balance" | "cashflow";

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
    <div
      className={`fety-balance-chart-mode${compact ? " fety-balance-chart-mode--compact" : ""}${className ? ` ${className}` : ""}`}
      role="group"
      aria-label="Chart view"
    >
      <button
        type="button"
        className={`fety-balance-chart-mode-btn${mode === "balance" ? " fety-balance-chart-mode-btn--active" : ""}`}
        aria-pressed={mode === "balance"}
        onClick={() => onModeChange("balance")}
      >
        Balance
      </button>
      <button
        type="button"
        className={`fety-balance-chart-mode-btn${mode === "cashflow" ? " fety-balance-chart-mode-btn--active" : ""}`}
        aria-pressed={mode === "cashflow"}
        onClick={() => onModeChange("cashflow")}
      >
        Cash flow
      </button>
    </div>
  );
}