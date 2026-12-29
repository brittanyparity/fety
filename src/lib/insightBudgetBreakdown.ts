import type { FetyStore } from "../types/fety";
import type { FinancialAnalysis } from "../types/analysis";
import { balanceAsOfISO, categoryActualSpendBetween, dateToISOLocal } from "./fetyCalculations";
import { transactionCountsInActualLedger, transactionLedgerDateISO } from "./transactionPosting";
import { monthlyFromFrequency } from "./scheduleAmounts";
import { filterBudgetCategories } from "./transactionCategories";
import { flowForTransactionType } from "./transactionTypes";

export type InsightBudgetPeriod = "monthly" | "quarterly" | "yearly";

export function insightPeriodFactor(period: InsightBudgetPeriod): number {
  if (period === "quarterly") return 3;
  if (period === "yearly") return 12;
  return 1;
}

export function insightPeriodLabel(period: InsightBudgetPeriod): string {
  if (period === "quarterly") return "This quarter";
  if (period === "yearly") return "This year";
  return "This month";
}

export function insightPeriodBounds(anchorISO: string, period: InsightBudgetPeriod): { startISO: string; endISO: string } {
  const d = new Date(`${anchorISO}T12:00:00`);
  const y = d.getFullYear();
  if (period === "yearly") {
    return { startISO: `${y}-01-01`, endISO: `${y}-12-31` };
  }
  if (period === "quarterly") {
    const q = Math.floor(d.getMonth() / 3);
    const start = new Date(y, q * 3, 1);
    const end = new Date(y, q * 3 + 3, 0);
    return { startISO: dateToISOLocal(start), endISO: dateToISOLocal(end) };
  }
  const start = new Date(y, d.getMonth(), 1);
  const end = new Date(y, d.getMonth() + 1, 0);
  return { startISO: dateToISOLocal(start), endISO: dateToISOLocal(end) };
}

const SLICE_COLORS = [
  "#2E8F66",
  "#5B8DEF",
  "#7B63E8",
  "#E85D8F",
  "#B07000",
  "#D14A34",
  "#0D9488",
  "#6366F1",
  "#DB2777",
  "#CA8A04",
  "#65A30D",
  "#0284C7",
  "#9333EA",
  "#EA580C",
  "#16A34A",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
  "#4B5563",
];

function inIsoRange(iso: string, startISO: string, endISO: string): boolean {
  return iso >= startISO && iso <= endISO;
}

function incomeRecordedByLabel(store: FetyStore, startISO: string, endISO: string): Map<string, number> {
  const asOf = balanceAsOfISO(store);
  const map = new Map<string, number>();
  for (const t of store.transactions) {
    if (!transactionCountsInActualLedger(t)) continue;
    const ledgerISO = transactionLedgerDateISO(t);
    if (ledgerISO < asOf || !inIsoRange(ledgerISO, startISO, endISO)) continue;
    if (t.amount <= 0 || flowForTransactionType(store, t.type) !== "income") continue;
    const label = (t.category || t.desc || "Other income").trim() || "Other income";
    map.set(label, (map.get(label) ?? 0) + Math.abs(t.amount));
  }
  return map;
}

export type InsightBreakdownRow = {
  name: string;
  amount: number;
  pct: number;
  fill: string;
  icon?: string;
};

function rowsToSlices(rows: { name: string; amount: number; icon?: string }[]): InsightBreakdownRow[] {
  const total = rows.reduce((s, r) => s + r.amount, 0);
  if (total <= 0.005) return [];
  return rows
    .filter((r) => r.amount > 0.005)
    .sort((a, b) => b.amount - a.amount)
    .map((r, i) => ({
      name: r.name,
      amount: r.amount,
      pct: Math.round((r.amount / total) * 1000) / 10,
      fill: SLICE_COLORS[i % SLICE_COLORS.length],
      icon: r.icon,
    }));
}

export function buildIncomeSourceBreakdown(
  store: FetyStore,
  period: InsightBudgetPeriod,
  anchorISO: string,
): InsightBreakdownRow[] {
  const factor = insightPeriodFactor(period);
  const { startISO, endISO } = insightPeriodBounds(anchorISO, period);
  const streams = store.incomeStreams ?? [];
  const recorded = incomeRecordedByLabel(store, startISO, endISO);

  const byName = new Map<string, { amount: number; icon: string }>();

  for (const s of streams) {
    const name = s.name.trim() || "Income";
    const planned = monthlyFromFrequency(s.amount, s.frequency) * factor;
    const recordedAmt = [...recorded.entries()].find(([k]) => k.toLowerCase() === name.toLowerCase())?.[1] ?? 0;
    const amount = recordedAmt > 0.005 ? Math.max(planned, recordedAmt) : planned;
    byName.set(name, { amount, icon: s.icon || "💵" });
  }

  for (const [label, amt] of recorded) {
    const hit = [...byName.keys()].find((k) => k.toLowerCase() === label.toLowerCase());
    if (!hit) {
      byName.set(label, { amount: amt, icon: "💵" });
    }
  }

  return rowsToSlices(
    [...byName.entries()].map(([name, v]) => ({ name, amount: v.amount, icon: v.icon })),
  );
}

export function buildSpendingBudgetBreakdown(
  store: FetyStore,
  analysis: FinancialAnalysis,
  period: InsightBudgetPeriod,
  anchorISO: string,
): InsightBreakdownRow[] {
  const factor = insightPeriodFactor(period);
  const { startISO, endISO } = insightPeriodBounds(anchorISO, period);
  const actualByCat = new Map(categoryActualSpendBetween(store, startISO, endISO).map((r) => [r.name, r.amount]));

  const byName = new Map<string, { amount: number; icon: string }>();

  const setRow = (name: string, icon: string, planned: number) => {
    const key = name.trim() || "Other";
    const actual = actualByCat.get(key) ?? 0;
    const amount = actual > 0.005 ? actual : planned;
    const prev = byName.get(key);
    if (prev) byName.set(key, { amount: prev.amount + amount, icon: prev.icon || icon });
    else byName.set(key, { amount, icon });
  };

  for (const bill of store.bills ?? []) {
    setRow(bill.name, bill.icon || "📋", monthlyFromFrequency(bill.amount, bill.frequency) * factor);
  }

  for (const c of filterBudgetCategories(store.categories)) {
    setRow(c.name, c.icon || "🏷️", Math.max(0, c.monthlyBudget) * factor);
  }

  const goalsPlanned = analysis.goalsMonthlyContributions * factor;
  if (goalsPlanned > 0.005) {
    setRow("Goals", "🎯", goalsPlanned);
  }

  for (const [name, actual] of actualByCat) {
    if (!byName.has(name)) {
      const cat = filterBudgetCategories(store.categories).find((c) => c.name === name);
      byName.set(name, { amount: actual, icon: cat?.icon ?? "📋" });
    }
  }

  return rowsToSlices([...byName.entries()].map(([name, v]) => ({ name, amount: v.amount, icon: v.icon })));
}