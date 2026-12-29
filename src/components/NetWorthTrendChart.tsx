import { useMemo } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { endingBalancesBetweenISOs, formatDisplayDate } from "../lib/fetyCalculations";
import type { FetyStore } from "../types/fety";
import { isZeroEndingBalance } from "../lib/calendarUi";
import { formatUsd } from "../lib/scheduleAmounts";

function shiftISO(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export default function NetWorthTrendChart({
  store,
  endISO,
  days = 30,
}: {
  store: FetyStore;
  endISO: string;
  days?: number;
}) {
  const data = useMemo(() => {
    const startISO = shiftISO(endISO, -(days - 1));
    const balances = endingBalancesBetweenISOs(store, startISO, endISO, null);
    return balances.map((p) => ({
      dateISO: p.dateISO,
      label: formatDisplayDate(p.dateISO),
      net: p.bal,
      balance: p.bal,
    }));
  }, [store, endISO, days]);

  const latest = data[data.length - 1];
  const earliest = data[0];
  const delta = latest && earliest ? latest.net - earliest.net : 0;
  const deltaPct = earliest && Math.abs(earliest.net) > 0.005 ? (delta / Math.abs(earliest.net)) * 100 : 0;
  const netAtZero = latest != null && isZeroEndingBalance(latest.net);
  const chartStroke = netAtZero ? "var(--amber-dk)" : "var(--clear-dk)";
  const chartFill = netAtZero ? "var(--amber)" : "var(--clear)";
  const chartGradientId = netAtZero ? "fety-networth-fill-zero" : "fety-networth-fill";

  return (
    <section className={`fety-networth-chart-card${netAtZero ? " fety-networth-chart-card--zero" : ""}`}>
      <header className="fety-networth-chart-head">
        <div>
          <p className="fety-label">Net worth</p>
          <p className="fety-networth-chart-total">{latest ? formatUsd(latest.net) : "—"}</p>
          {latest && earliest ? (
            <p
              className={`fety-networth-chart-delta${
                netAtZero
                  ? " fety-networth-chart-delta--zero"
                  : delta >= 0
                    ? " fety-networth-chart-delta--up"
                    : " fety-networth-chart-delta--down"
              }`}
            >
              {delta >= 0 ? "+" : ""}
              {formatUsd(delta)} ({deltaPct >= 0 ? "+" : ""}
              {deltaPct.toFixed(1)}%) over {days} days
            </p>
          ) : null}
        </div>
      </header>
      <div className="fety-networth-chart-plot">
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={chartGradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={chartFill} stopOpacity={0.35} />
                <stop offset="100%" stopColor={chartFill} stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
            <YAxis
              tick={{ fontSize: 10, fill: "var(--ink-3)" }}
              axisLine={false}
              tickLine={false}
              width={52}
              tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
            />
            <Tooltip
              formatter={(value: number) => formatUsd(value)}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ""}
              contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid var(--border)" }}
            />
            <Area type="monotone" dataKey="net" stroke={chartStroke} strokeWidth={2} fill={`url(#${chartGradientId})`} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}