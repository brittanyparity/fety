import type { CategoryMixSlice } from "../../views/InsightsBriefing";
import { formatUsd } from "../../lib/scheduleAmounts";

function squarify(items: CategoryMixSlice[], width: number, height: number) {
  const total = items.reduce((s, i) => s + i.amount, 0) || 1;
  let x = 0;
  let y = 0;
  let rowH = height;
  const nodes: { slice: CategoryMixSlice; x: number; y: number; w: number; h: number }[] = [];
  let row: CategoryMixSlice[] = [];
  let rowSum = 0;

  const flushRow = () => {
    if (!row.length) return;
    const rowTotal = rowSum || 1;
    let cx = x;
    row.forEach((slice) => {
      const w = (slice.amount / rowTotal) * (width - x);
      nodes.push({ slice, x: cx, y, w, h: rowH });
      cx += w;
    });
    y += rowH;
    x = 0;
    row = [];
    rowSum = 0;
    rowH = Math.max(0, height - y);
  };

  items.forEach((slice) => {
    row.push(slice);
    rowSum += slice.amount;
    if (rowSum / total >= 0.22 || row.length >= 4) flushRow();
  });
  flushRow();
  return nodes;
}

export default function InsightTreemap({
  slices,
  height = 200,
  emptyMessage = "Nothing to show yet.",
}: {
  slices: CategoryMixSlice[];
  height?: number;
  emptyMessage?: string;
}) {
  if (slices.length === 0) {
    return <p className="fety-insight-treemap-empty">{emptyMessage}</p>;
  }

  const sorted = [...slices].sort((a, b) => b.amount - a.amount).slice(0, 12);
  const layout = squarify(sorted, 100, 100);

  return (
    <div className="fety-insight-treemap" style={{ height }} role="img" aria-label="Treemap breakdown">
      {layout.map(({ slice, x, y, w, h }) => (
        <div
          key={slice.name}
          className="fety-insight-treemap-cell"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: `${w}%`,
            height: `${h}%`,
            background: slice.fill,
          }}
          title={`${slice.name}: ${formatUsd(slice.amount)} (${slice.pct}%)`}
        >
          {w >= 14 && h >= 18 ? (
            <>
              <span className="fety-insight-treemap-label">{slice.name}</span>
              <span className="fety-insight-treemap-meta">
                {formatUsd(slice.amount)} · {slice.pct}%
              </span>
            </>
          ) : null}
        </div>
      ))}
    </div>
  );
}