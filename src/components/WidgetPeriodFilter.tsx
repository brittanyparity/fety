export type PeriodOption<T extends string> = {
  id: T;
  label: string;
  /** Accessible name when the visible label is abbreviated. */
  buttonAriaLabel?: string;
};

/** Compact period chips for dashboard widgets (not a card — just a control row). */
export default function WidgetPeriodFilter<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = "Period",
  compact = false,
  className = "",
  variant = "group",
  getTabId,
  getTabControls,
  isTabSelected,
}: {
  options: readonly PeriodOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
  compact?: boolean;
  className?: string;
  variant?: "group" | "tab";
  getTabId?: (id: T) => string;
  getTabControls?: (id: T) => string | undefined;
  isTabSelected?: (id: T) => boolean;
}) {
  const isTab = variant === "tab";

  return (
    <div
      className={`fety-widget-period${compact ? " fety-widget-period--compact" : ""}${className ? ` ${className}` : ""}`}
      role={isTab ? "tablist" : "group"}
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const active = isTab ? (isTabSelected ? isTabSelected(opt.id) : opt.id === value) : opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role={isTab ? "tab" : undefined}
            id={isTab && getTabId ? getTabId(opt.id) : undefined}
            aria-controls={isTab && getTabControls ? getTabControls(opt.id) : undefined}
            className={`fety-widget-period-btn${active ? " fety-widget-period-btn-active" : ""}`}
            aria-pressed={isTab ? undefined : active}
            aria-selected={isTab ? active : undefined}
            aria-label={opt.buttonAriaLabel}
            onClick={() => onChange(opt.id)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}