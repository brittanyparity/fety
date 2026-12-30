import { useMemo, type ReactNode } from "react";
import { computeSummary, todayISO } from "../lib/fetyCalculations";
import { analyzeStore } from "../lib/financialAnalysis";
import type { FetyStore } from "../types/fety";
import HomeInsightCharts from "../views/HomeInsightCharts";

export default function MobileInsightsTab({
  store,
  balanceChart,
  onUpdateProfile,
}: {
  store: FetyStore;
  balanceChart?: ReactNode;
  onUpdateProfile?: (u: Partial<FetyStore["profile"]>) => void;
}) {
  const focusDateISO = todayISO();
  const focusDate = useMemo(() => new Date(`${focusDateISO}T12:00:00`), [focusDateISO]);
  const summary = useMemo(() => computeSummary(store, focusDate), [store, focusDate]);
  const analysis = useMemo(() => analyzeStore(store, focusDate), [store, focusDate]);

  return (
    <div className="fety-mobile-insights">
      <HomeInsightCharts
        analysis={analysis}
        summary={summary}
        store={store}
        focusDateISO={focusDateISO}
        layout="tiles"
        balanceChart={balanceChart}
        onUpdateProfile={onUpdateProfile}
      />
    </div>
  );
}
