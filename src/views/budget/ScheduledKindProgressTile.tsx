import {
  scheduledKindDisplayMetrics,
  scheduledProgressFootLabel,
  type ScheduledKindProgressRow,
} from "../../lib/scheduledKindProgress";

function barVariant(over: boolean, remaining: number, monthlyScheduled: number): "default" | "tight" | "over" {
  if (over) return "over";
  const tight = monthlyScheduled > 0 && remaining > 0 && remaining <= 10;
  if (tight) return "tight";
  return "default";
}

function progressSoFarLabel(kind: ScheduledKindProgressRow["kind"]): string {
  if (kind === "income") return "earned so far";
  if (kind === "bill") return "due so far";
  return "scheduled so far";
}

export default function ScheduledKindProgressTile({
  row,
  usd,
}: {
  row: ScheduledKindProgressRow;
  usd: (n: number) => string;
}) {
  const display = scheduledKindDisplayMetrics(row);
  const variant = barVariant(display.over, display.remaining, display.monthlyScheduled);

  return (
    <div className={`fety-budget-category-tile fety-budget-scheduled-kind-tile fety-budget-scheduled-kind-tile--${row.kind}`}>
      <div className="fety-budget-category-tile-top">
        <h3 className="fety-budget-category-name">
          <span className="fety-budget-category-icon" aria-hidden>
            {row.icon}
          </span>
          <span className="fety-budget-category-name-text">{row.label}</span>
        </h3>
      </div>
      <div className="fety-budget-category-amounts">
        <span className="fety-budget-category-spent" title={progressSoFarLabel(row.kind)}>
          {usd(display.monthRecorded)}
        </span>
        <span className="fety-budget-category-cap" title="Full month planned">
          {usd(row.monthlyScheduled)}
        </span>
      </div>
      <div
        className="fety-budget-category-bar"
        role="progressbar"
        aria-valuenow={display.budgetUsedPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${row.label} progress this month`}
      >
        <div
          className={`fety-budget-category-bar-fill fety-budget-category-bar-fill--${variant}`}
          style={{ width: `${display.budgetUsedPct}%` }}
        />
      </div>
      <p className={`fety-budget-category-foot${display.over ? " fety-budget-category-foot--over" : ""}`}>
        {scheduledProgressFootLabel(
          row.kind,
          row.monthlyScheduled,
          row.monthRecorded,
          usd,
          progressSoFarLabel(row.kind),
        )}
      </p>
    </div>
  );
}
