import { useMemo } from "react";
import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import { endingBalancesBetweenISOs } from "../lib/fetyCalculations";
import type { FetyStore } from "../types/fety";

function shiftISO(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function AccountBalanceSparkline({
  store,
  accountId,
  endISO,
  days = 14,
}: {
  store: FetyStore;
  accountId: string;
  endISO: string;
  days?: number;
}) {
  const data = useMemo(() => {
    const startISO = shiftISO(endISO, -(days - 1));
    return endingBalancesBetweenISOs(store, startISO, endISO, accountId).map((p) => ({
      v: p.bal,
    }));
  }, [store, accountId, endISO, days]);

  if (data.length < 2) return null;

  return (
    <div className="fety-account-sparkline" aria-hidden>
      <ResponsiveContainer width="100%" height={36}>
        <LineChart data={data}>
          <YAxis domain={["dataMin", "dataMax"]} hide />
          <Line type="monotone" dataKey="v" stroke="var(--clear-dk)" strokeWidth={1.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}