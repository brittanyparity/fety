import type { CategoryMixSlice } from "../../views/InsightsBriefing";
import { formatUsd } from "../../lib/scheduleAmounts";
import { treemapCellStyle } from "./insightChartColors";

export type TreemapSlice = CategoryMixSlice & { icon?: string };
export type TreemapColumnCount = 3 | 4;
export type TreemapLayoutMode = "columns" | "stack";
/** Mobile stack: income stays single column; spending uses 2 cols for smaller slices. */
export type TreemapStackStyle = "income" | "spending";

type TreemapNode = {
  slice: TreemapSlice;
  x: number;
  y: number;
  w: number;
  h: number;
};

function sumAmount(items: TreemapSlice[]): number {
  return items.reduce((total, item) => total + item.amount, 0);
}

const STACK_MIN_TILE_HEIGHT_PCT = 6.5;

function stackInColumn(
  items: TreemapSlice[],
  x: number,
  w: number,
  options?: { minHeightPct?: number },
): TreemapNode[] {
  if (items.length === 0 || w <= 0) return [];
  const total = sumAmount(items) || 1;
  let heights = items.map((slice) => (slice.amount / total) * 100);
  const minPct = options?.minHeightPct;
  if (minPct != null && minPct > 0) {
    heights = heights.map((h) => Math.max(h, minPct));
    const heightSum = heights.reduce((sum, h) => sum + h, 0) || 1;
    heights = heights.map((h) => (h / heightSum) * 100);
  }
  let y = 0;
  return items.map((slice, index) => {
    const h = heights[index];
    const node: TreemapNode = { slice, x, y, w, h };
    y += h;
    return node;
  });
}

/** Spending 4-col: keep the largest category from dominating horizontal space. */
const SPENDING_FIRST_COLUMN_MAX_PCT = 40;

function columnWidthPercents(
  columnTotals: number[],
  options?: { maxFirstColumnPct?: number },
): number[] {
  const grandTotal = columnTotals.reduce((sum, value) => sum + value, 0) || 1;
  const widths = columnTotals.map((total) => (total / grandTotal) * 100);
  const cap = options?.maxFirstColumnPct;
  if (cap == null || widths[0] <= cap) return widths;

  const excess = widths[0] - cap;
  widths[0] = cap;
  const tailSum = widths.slice(1).reduce((sum, value) => sum + value, 0) || 1;
  for (let i = 1; i < widths.length; i++) {
    widths[i] += excess * (widths[i] / tailSum);
  }
  return widths;
}

function layoutColumnGroups(
  columnItems: TreemapSlice[][],
  options?: { maxFirstColumnPct?: number },
): TreemapNode[] {
  const columnTotals = columnItems.map((items) => sumAmount(items));
  const widths = columnWidthPercents(columnTotals, options);

  let x = 0;
  const nodes: TreemapNode[] = [];
  columnItems.forEach((items, index) => {
    const w = widths[index];
    if (w > 0 && items.length > 0) {
      nodes.push(...stackInColumn(items, x, w));
    }
    x += w;
  });
  return nodes;
}

/** Two tiles: side-by-side widths match each slice’s share of total. */
/** Chain remaining slices so each step is closest % to the previous (read left→right, then down col 4). */
function orderBySimilarPercentages(slices: TreemapSlice[]): TreemapSlice[] {
  if (slices.length <= 1) return [...slices];

  const remaining = [...slices].sort((a, b) => b.amount - a.amount);
  const ordered: TreemapSlice[] = [];
  let current = remaining.shift()!;
  ordered.push(current);

  while (remaining.length > 0) {
    let pick = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const diff = Math.abs(remaining[i].pct - current.pct);
      if (
        diff < bestDiff ||
        (diff === bestDiff && remaining[i].amount > remaining[pick].amount)
      ) {
        bestDiff = diff;
        pick = i;
      }
    }
    current = remaining.splice(pick, 1)[0];
    ordered.push(current);
  }

  return ordered;
}

function layoutTwoProportional(slices: TreemapSlice[]): TreemapNode[] {
  const total = sumAmount(slices) || 1;
  let x = 0;
  return slices.map((slice) => {
    const w = (slice.amount / total) * 100;
    const node: TreemapNode = { slice, x, y: 0, w, h: 100 };
    x += w;
    return node;
  });
}

function buildColumnItemGroups(slices: TreemapSlice[], columns: TreemapColumnCount): TreemapSlice[][] {
  const n = slices.length;
  const largest = slices[0] ? [slices[0]] : [];
  const tail = orderBySimilarPercentages(slices.slice(1));

  if (columns === 4) {
    return [
      largest,
      tail[0] ? [tail[0]] : [],
      tail[1] ? [tail[1]] : [],
      tail.length > 2 ? tail.slice(2) : [],
    ];
  }

  // 3 columns (income and default)
  return [largest, tail.slice(0, 2), tail.slice(2)];
}

function layoutTreemap(
  slices: TreemapSlice[],
  columns: TreemapColumnCount,
  layoutMode: TreemapLayoutMode,
): TreemapNode[] {
  const n = slices.length;
  if (n === 0) return [];
  if (n === 1) {
    return [{ slice: slices[0], x: 0, y: 0, w: 100, h: 100 }];
  }
  if (layoutMode === "stack") {
    return stackInColumn(slices, 0, 100, { minHeightPct: STACK_MIN_TILE_HEIGHT_PCT });
  }
  if (n === 2) {
    return layoutTwoProportional(slices);
  }
  const layoutOptions =
    columns === 4 ? { maxFirstColumnPct: SPENDING_FIRST_COLUMN_MAX_PCT } : undefined;
  return layoutColumnGroups(buildColumnItemGroups(slices, columns), layoutOptions);
}

/** Even gutter on every side of each tile (including the map edge). */
const TILE_GAP_PCT = 1;

function insetTileGap(node: TreemapNode): TreemapNode {
  const gap = TILE_GAP_PCT;
  const w = Math.max(0, node.w - gap);
  const h = Math.max(0, node.h - gap);
  if (w <= 0 || h <= 0) {
    return { ...node, w: 0, h: 0 };
  }
  return {
    ...node,
    x: node.x + gap / 2,
    y: node.y + gap / 2,
    w,
    h,
  };
}

function tileTextTier(w: number, h: number): "lg" | "md" | "sm" {
  if (w >= 24 && h >= 28) return "lg";
  if (w >= 14 && h >= 18) return "md";
  return "sm";
}

function isHorizontalTile(w: number, h: number): boolean {
  return w > h;
}

const STACK_ROW_MIN_HEIGHT_PX = 60;

function stackTileMinHeight(pct: number, stackStyle: TreemapStackStyle): number {
  if (stackStyle === "spending") {
    return Math.round(52 + pct * 1.55);
  }
  return Math.max(
    STACK_ROW_MIN_HEIGHT_PX,
    Math.round(STACK_ROW_MIN_HEIGHT_PX + pct * 0.85),
  );
}

/** All but the two smallest stay full width; the bottom pair shares one row. */
function partitionSpendingStack(slices: TreemapSlice[]): {
  fullWidth: TreemapSlice[];
  grid: TreemapSlice[];
} {
  if (slices.length <= 2) {
    return { fullWidth: slices, grid: [] };
  }
  return {
    fullWidth: slices.slice(0, -2),
    grid: [...slices.slice(-2)].sort((a, b) => b.amount - a.amount),
  };
}

function TreemapCellBody({
  slice,
  tier,
  useInline,
  shortName,
  compact,
}: {
  slice: TreemapSlice;
  tier: "lg" | "md" | "sm";
  useInline: boolean;
  shortName: string;
  compact: boolean;
}) {
  if (useInline) {
    return (
      <div className="fety-insight-treemap-inline-row">
        {slice.icon ? (
          <span className="fety-insight-treemap-emoji fety-insight-treemap-emoji--sm" aria-hidden>
            {slice.icon}
          </span>
        ) : null}
        <span className="fety-insight-treemap-label fety-insight-treemap-label--sm">{shortName}</span>
        <span className="fety-insight-treemap-meta fety-insight-treemap-meta--sm fety-insight-treemap-value-pair">
          {formatUsd(slice.amount)} · {slice.pct}%
        </span>
      </div>
    );
  }

  return (
    <>
      {slice.icon ? (
        <span className={`fety-insight-treemap-emoji${compact ? " fety-insight-treemap-emoji--sm" : ""}`} aria-hidden>
          {slice.icon}
        </span>
      ) : null}
      <span className={`fety-insight-treemap-label${compact ? " fety-insight-treemap-label--sm" : ""}`}>
        {compact ? shortName : slice.name}
      </span>
      <span className={`fety-insight-treemap-meta${compact ? " fety-insight-treemap-meta--sm" : ""}`}>
        {formatUsd(slice.amount)} · {slice.pct}%
      </span>
    </>
  );
}

export default function InsightTreemap({
  slices,
  height,
  emptyMessage = "Nothing to show yet.",
  columns = 3,
  layoutMode = "columns",
  stackStyle = "income",
}: {
  slices: TreemapSlice[];
  height?: number;
  emptyMessage?: string;
  columns?: TreemapColumnCount;
  layoutMode?: TreemapLayoutMode;
  stackStyle?: TreemapStackStyle;
}) {
  if (slices.length === 0) {
    return <p className="fety-insight-treemap-empty">{emptyMessage}</p>;
  }

  const sorted = [...slices].sort((a, b) => b.amount - a.amount).slice(0, 12);

  if (layoutMode === "stack") {
    const renderStackTile = (slice: TreemapSlice, width: "full" | "half") => {
      const textStyle = treemapCellStyle(slice.fill);
      const rowMinHeight = stackTileMinHeight(slice.pct, stackStyle);
      const useInline = width === "half";
      const shortName = slice.name.length > 16 ? `${slice.name.slice(0, 14)}…` : slice.name;

      return (
        <div
          key={slice.name}
          className={`fety-insight-treemap-cell fety-insight-treemap-cell--stack-row fety-insight-treemap-cell--${useInline ? "sm" : "md"}${width === "half" ? " fety-insight-treemap-cell--stack-half" : " fety-insight-treemap-cell--stack-full"}${useInline ? " fety-insight-treemap-cell--inline" : ""}`}
          style={{
            flex: "0 0 auto",
            minHeight: rowMinHeight,
            background: slice.fill,
            color: textStyle.color,
            textShadow: textStyle.textShadow,
          }}
          title={`${slice.icon ? `${slice.icon} ` : ""}${slice.name}: ${formatUsd(slice.amount)} (${slice.pct}%)`}
        >
          <TreemapCellBody
            slice={slice}
            tier={useInline ? "sm" : "md"}
            useInline={useInline}
            shortName={shortName}
            compact={useInline}
          />
        </div>
      );
    };

    const stackClass =
      stackStyle === "spending"
        ? "fety-insight-treemap--stack fety-insight-treemap--stack-spending"
        : "fety-insight-treemap--stack";

    if (stackStyle === "spending") {
      const { fullWidth, grid } = partitionSpendingStack(sorted);
      return (
        <div className={stackClass} role="img" aria-label="Treemap breakdown">
          {fullWidth.map((slice) => renderStackTile(slice, "full"))}
          {grid.length > 0 ? (
            <div className="fety-insight-treemap-stack-grid">
              {grid.map((slice) => renderStackTile(slice, "half"))}
            </div>
          ) : null}
        </div>
      );
    }

    return (
      <div className={stackClass} role="img" aria-label="Treemap breakdown">
        {sorted.map((slice) => renderStackTile(slice, "full"))}
      </div>
    );
  }

  const layout = layoutTreemap(sorted, columns, layoutMode).map(insetTileGap);

  const columnHeight = height ?? 280;

  return (
    <div className="fety-insight-treemap" style={{ height: columnHeight }} role="img" aria-label="Treemap breakdown">
      {layout.map(({ slice, x, y, w, h }) => {
        if (w <= 0 || h <= 0) return null;
        const textStyle = treemapCellStyle(slice.fill);
        const tier = tileTextTier(w, h);
        const useInline = tier === "sm" && isHorizontalTile(w, h);
        const shortName = slice.name.length > 14 ? `${slice.name.slice(0, 12)}…` : slice.name;
        const compact = tier === "sm";

        return (
          <div
            key={slice.name}
            className={`fety-insight-treemap-cell fety-insight-treemap-cell--${tier}${useInline ? " fety-insight-treemap-cell--inline" : ""}`}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              width: `${w}%`,
              height: `${h}%`,
              background: slice.fill,
              color: textStyle.color,
              textShadow: textStyle.textShadow,
            }}
            title={`${slice.icon ? `${slice.icon} ` : ""}${slice.name}: ${formatUsd(slice.amount)} (${slice.pct}%)`}
          >
            <TreemapCellBody
              slice={slice}
              tier={tier}
              useInline={useInline}
              shortName={shortName}
              compact={compact}
            />
          </div>
        );
      })}
    </div>
  );
}