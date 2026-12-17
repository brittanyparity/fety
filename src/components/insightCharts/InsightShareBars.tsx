import type { CategoryMixSlice } from "../../views/InsightsBriefing";
import { formatUsd } from "../../lib/scheduleAmounts";

export default function InsightShareBars({
  slices,
  emptyMessage = "Nothing to show yet.",
  barClassName = "",
}: {
  slices: CategoryMixSlice[];
  emptyMessage?: string;
  barClassName?: string;
}) {
  if (slices.length === 0) {
    return <p className="fety-insight-share-bars-empty">{emptyMessage}</p>;
  }
  const max = Math.max(...slices.map((s) => s.amount), 0.01);

  return (
    <ul className="fety-insight-share-bars" aria-label="Breakdown by share">
      {slices.map((s) => {
        const widthPct = Math.max(4, Math.round((s.amount / max) * 100));
        return (
          <li key={s.name} className="fety-insight-share-bars-row">
            <div className="fety-insight-share-bars-row-head">
              <span className="fety-insight-share-bars-name">{s.name}</span>
              <span className="fety-insight-share-bars-value">
                {formatUsd(s.amount)} <span className="fety-insight-share-bars-pct">({s.pct}%)</span>
              </span>
            </div>
            <div className="fety-insight-share-bars-track" aria-hidden>
              <p
                className={`fety-insight-share-bars-fill${barClassName ? ` ${barClassName}` : ""}`}
                style={{ width: `${widthPct}%`, background: s.fill }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}