import type { FetyStore, Transaction } from "../types/fety";
import { nextIncomeOccurrenceOnOrAfter, rebuildTransactionsWithBillSchedule } from "./billScheduling";
import { endingBalanceOnDate, todayISO, dateToISOLocal } from "./fetyCalculations";
import { transactionLedgerDateISO, filterTransactionsForLedger } from "./transactionPosting";
import { flowForTransactionType } from "./transactionTypes";
import { weekRangeISO, calendarMonthBounds, isoInInclusiveRange } from "./scheduleMonthTotals";
import { roundMoney } from "./scheduleAmounts";

export const AFFORDABILITY_CASH_BUFFER_NOTICE =
  "Set a minimum cash buffer so Fety knows how much to keep in reserve.";

export type AffordabilityPeriodMode = "next-payday" | "week" | "month" | "custom";

export type AffordabilityStatus =
  | "on-track"
  | "limited"
  | "below-buffer"
  | "shortfall"
  | "incomplete";

export type AffordabilityForecastOptions = {
  periodMode?: AffordabilityPeriodMode;
  customEndISO?: string;
  /** Minimum cash to preserve; null = not configured. */
  cashBuffer?: number | null;
  ref?: Date;
};

export type AffordabilityForecastResult = {
  safeToSpend: number | null;
  dailySpendingGuide: number | null;
  nextPaydayDate: string | null;
  nextPaydayAmount: number | null;
  upcomingCommitments: number | null;
  protectedSavings: number | null;
  startingBalance: number | null;
  projectedEndingBalance: number | null;
  lowestProjectedBalance: number | null;
  lowestBalanceDate: string | null;
  minimumCashBuffer: number | null;
  forecastStartDate: string;
  forecastEndDate: string;
  periodMode: AffordabilityPeriodMode;
  status: AffordabilityStatus;
  warnings: string[];
  confidence: "building" | "good" | "high";
};

export type PurchaseSimulationResult = {
  affordable: boolean;
  message: string;
  adjustedSafeToSpend: number;
  adjustedLowestBalance: number;
  adjustedEndingBalance: number;
  remainingSpendingRoom: number;
};

function isInflow(store: FetyStore, t: Transaction): boolean {
  return flowForTransactionType(store, t.type) === "income";
}

function isOutflow(store: FetyStore, t: Transaction): boolean {
  const flow = flowForTransactionType(store, t.type);
  return flow === "expense" || flow === "bill";
}

function enumerateDatesInclusive(startISO: string, endISO: string): string[] {
  if (endISO < startISO) return [];
  const out: string[] = [];
  const cursor = new Date(`${startISO}T12:00:00`);
  const end = new Date(`${endISO}T12:00:00`);
  while (cursor.getTime() <= end.getTime()) {
    out.push(dateToISOLocal(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

export function daysInclusive(startISO: string, endISO: string): number {
  return Math.max(0, enumerateDatesInclusive(startISO, endISO).length);
}

export function resolveNextPayday(
  store: FetyStore,
  ref = new Date(),
): { dateISO: string | null; amount: number | null } {
  const streams = store.incomeStreams ?? [];
  let bestDate: string | null = null;
  let bestAmount: number | null = null;
  for (const stream of streams) {
    const next = nextIncomeOccurrenceOnOrAfter(stream, ref);
    if (!next) continue;
    if (!bestDate || next < bestDate) {
      bestDate = next;
      bestAmount = Math.abs(stream.amount);
    }
  }
  if (bestDate) return { dateISO: bestDate, amount: bestAmount };

  const today = todayISO();
  const futureIncome = store.transactions
    .filter((t) => isInflow(store, t) && transactionLedgerDateISO(t) > today)
    .sort((a, b) => transactionLedgerDateISO(a).localeCompare(transactionLedgerDateISO(b)));
  const first = futureIncome[0];
  if (first) {
    return { dateISO: transactionLedgerDateISO(first), amount: Math.abs(first.amount) };
  }
  return { dateISO: null, amount: null };
}

export function resolveForecastEndISO(
  store: FetyStore,
  mode: AffordabilityPeriodMode,
  ref: Date,
  customEndISO?: string,
): { endISO: string; warnings: string[] } {
  const today = todayISO();
  const warnings: string[] = [];
  if (mode === "custom" && customEndISO && customEndISO >= today) {
    return { endISO: customEndISO, warnings };
  }
  if (mode === "week") {
    return { endISO: weekRangeISO(ref).endISO, warnings };
  }
  if (mode === "month") {
    const { end } = calendarMonthBounds(ref);
    return { endISO: dateToISOLocal(end), warnings };
  }
  const payday = resolveNextPayday(store, ref);
  if (payday.dateISO && payday.dateISO >= today) {
    return { endISO: payday.dateISO, warnings };
  }
  warnings.push("Next payday is not configured — using the end of this week as the forecast period.");
  return { endISO: weekRangeISO(ref).endISO, warnings };
}

function netFlowOnTransaction(store: FetyStore, t: Transaction): number {
  const flow = flowForTransactionType(store, t.type);
  if (flow === "transfer") return 0;
  if (flow === "income") return Math.abs(t.amount);
  if (isOutflow(store, t)) return -Math.abs(t.amount);
  return t.amount;
}

/** Same projected ledger as calendar / balances: bills, income streams, and recurring rules expanded to dates. */
export function projectedLedgerTransactions(store: FetyStore, ref = new Date()): Transaction[] {
  return rebuildTransactionsWithBillSchedule(store, ref);
}

function ledgerTransactionsThrough(
  store: FetyStore,
  endISO: string,
  ref: Date,
): Transaction[] {
  return filterTransactionsForLedger(projectedLedgerTransactions(store, ref), endISO, "projected");
}

/** Net cash change by date for transactions strictly after `afterISO` through `endISO`. */
export function buildFutureDailyNetFlows(
  store: FetyStore,
  afterISO: string,
  endISO: string,
  ref = new Date(),
): Map<string, number> {
  const map = new Map<string, number>();
  const txs = ledgerTransactionsThrough(store, endISO, ref);
  for (const t of txs) {
    const d = transactionLedgerDateISO(t);
    if (d <= afterISO || d > endISO) continue;
    const net = netFlowOnTransaction(store, t);
    if (net === 0) continue;
    map.set(d, roundMoney((map.get(d) ?? 0) + net));
  }
  return map;
}

/** Sum of scheduled outflows with dates after `afterISO` through `endISO` (each line item, not net-per-day). */
export function sumUpcomingOutflowCommitments(
  store: FetyStore,
  afterISO: string,
  endISO: string,
  ref = new Date(),
): number {
  if (endISO <= afterISO) return 0;
  let out = 0;
  for (const t of ledgerTransactionsThrough(store, endISO, ref)) {
    const d = transactionLedgerDateISO(t);
    if (d <= afterISO || d > endISO) continue;
    if (!isOutflow(store, t)) continue;
    out += Math.abs(t.amount);
  }
  return roundMoney(out);
}

export type DailyBalanceWalk = {
  startingBalance: number;
  endingBalance: number;
  lowestBalance: number;
  lowestBalanceDate: string;
  totalInflows: number;
  totalOutflows: number;
};

export function walkDailyBalances(
  startingBalance: number,
  periodStartISO: string,
  endISO: string,
  futureDailyNet: Map<string, number>,
): DailyBalanceWalk {
  let balance = startingBalance;
  let lowest = startingBalance;
  let lowestDate = periodStartISO;
  let totalInflows = 0;
  let totalOutflows = 0;

  for (const d of enumerateDatesInclusive(periodStartISO, endISO)) {
    if (d > periodStartISO) {
      const net = futureDailyNet.get(d) ?? 0;
      if (net > 0) totalInflows += net;
      else totalOutflows += Math.abs(net);
      balance = roundMoney(balance + net);
    }
    if (balance < lowest) {
      lowest = balance;
      lowestDate = d;
    }
  }

  return {
    startingBalance: roundMoney(startingBalance),
    endingBalance: roundMoney(balance),
    lowestBalance: roundMoney(lowest),
    lowestBalanceDate: lowestDate,
    totalInflows: roundMoney(totalInflows),
    totalOutflows: roundMoney(totalOutflows),
  };
}

function protectedSavingsEstimate(store: FetyStore, today: string, endISO: string): number {
  const days = daysInclusive(today, endISO);
  if (days === 0) return 0;
  const monthFactor = days / 30.437;
  return roundMoney(
    store.goals.reduce((sum, g) => sum + Math.max(0, g.monthlyContribution ?? 0) * monthFactor, 0),
  );
}

function deriveStatus(
  safeToSpend: number,
  lowest: number,
  buffer: number,
  incomplete: boolean,
): AffordabilityStatus {
  if (incomplete) return "incomplete";
  if (lowest < 0) return "shortfall";
  if (lowest < buffer) return "below-buffer";
  if (safeToSpend <= 0) return "limited";
  if (safeToSpend < buffer * 2) return "limited";
  return "on-track";
}

export function calculateAffordabilityForecast(
  store: FetyStore,
  options: AffordabilityForecastOptions = {},
): AffordabilityForecastResult {
  const ref = options.ref ?? new Date();
  const today = todayISO();
  const periodMode = options.periodMode ?? "next-payday";
  const { endISO: forecastEndDate, warnings: periodWarnings } = resolveForecastEndISO(
    store,
    periodMode,
    ref,
    options.customEndISO,
  );
  const warnings = [...periodWarnings];

  const hasAccounts = (store.accounts?.length ?? 0) > 0;
  const hasProfileLedger =
    store.profile.startingBalance !== undefined && store.profile.balanceAsOfISO !== undefined;
  const hasBalance = hasAccounts || hasProfileLedger;
  if (!hasBalance) {
    warnings.push("Add your current account balance to calculate your spending room.");
  }

  const cashBuffer =
    options.cashBuffer === undefined || options.cashBuffer === null
      ? null
      : Math.max(0, options.cashBuffer);
  if (cashBuffer === null) {
    warnings.push(AFFORDABILITY_CASH_BUFFER_NOTICE);
  }
  const bufferForCalc = cashBuffer ?? 0;

  const forecastStore: FetyStore = {
    ...store,
    transactions: projectedLedgerTransactions(store, ref),
  };
  const startingBalance = hasBalance ? roundMoney(endingBalanceOnDate(forecastStore, today)) : null;
  const futureDailyNet = buildFutureDailyNetFlows(forecastStore, today, forecastEndDate, ref);
  const walk =
    startingBalance !== null
      ? walkDailyBalances(startingBalance, today, forecastEndDate, futureDailyNet)
      : null;

  const payday = resolveNextPayday(store, ref);
  const upcomingCommitments =
    startingBalance !== null
      ? sumUpcomingOutflowCommitments(forecastStore, today, forecastEndDate, ref)
      : null;
  const protectedSavings =
    startingBalance !== null ? protectedSavingsEstimate(store, today, forecastEndDate) : null;

  let safeToSpend: number | null = null;
  let dailySpendingGuide: number | null = null;
  if (walk) {
    const lowestAvailable = walk.lowestBalance;
    safeToSpend = roundMoney(Math.max(0, lowestAvailable - bufferForCalc));
    const remainingDays = daysInclusive(today, forecastEndDate);
    if (remainingDays > 0 && safeToSpend > 0) {
      dailySpendingGuide = roundMoney(safeToSpend / remainingDays);
    } else if (remainingDays > 0) {
      dailySpendingGuide = 0;
    }
    if (lowestAvailable < bufferForCalc) {
      warnings.push("Your projected balance may fall below your preferred cash buffer during this period.");
    }
    if (walk.lowestBalance < 0) {
      warnings.push("Your forecast shows a potential cash shortfall before the end of this period.");
    }
  } else {
    safeToSpend = null;
  }

  const incomplete = startingBalance === null;
  const status = walk
    ? deriveStatus(safeToSpend ?? 0, walk.lowestBalance, bufferForCalc, incomplete)
    : "incomplete";

  let confidence: AffordabilityForecastResult["confidence"] = "building";
  if (!incomplete && (store.bills?.length ?? 0) + (store.incomeStreams?.length ?? 0) > 0) {
    confidence = payday.dateISO ? "high" : "good";
  }

  return {
    safeToSpend,
    dailySpendingGuide,
    nextPaydayDate: payday.dateISO,
    nextPaydayAmount: payday.amount,
    upcomingCommitments,
    protectedSavings,
    startingBalance,
    projectedEndingBalance: walk?.endingBalance ?? null,
    lowestProjectedBalance: walk?.lowestBalance ?? null,
    lowestBalanceDate: walk?.lowestBalanceDate ?? today,
    minimumCashBuffer: cashBuffer,
    forecastStartDate: today,
    forecastEndDate,
    periodMode,
    status,
    warnings,
    confidence,
  };
}

export function simulateAffordabilityPurchase(
  store: FetyStore,
  purchaseAmount: number,
  options: AffordabilityForecastOptions & { purchaseDateISO?: string },
): PurchaseSimulationResult | null {
  const base = calculateAffordabilityForecast(store, options);
  if (base.startingBalance === null || purchaseAmount <= 0 || !Number.isFinite(purchaseAmount)) {
    return null;
  }

  const today = todayISO();
  const purchaseDate =
    options.purchaseDateISO && isoInInclusiveRange(options.purchaseDateISO, today, base.forecastEndDate)
      ? options.purchaseDateISO
      : today;

  const simRef = options.ref ?? new Date();
  const futureDailyNet = buildFutureDailyNetFlows(store, today, base.forecastEndDate, simRef);
  futureDailyNet.set(purchaseDate, roundMoney((futureDailyNet.get(purchaseDate) ?? 0) - purchaseAmount));

  const walk = walkDailyBalances(base.startingBalance, today, base.forecastEndDate, futureDailyNet);
  const buffer = base.minimumCashBuffer ?? 0;
  const adjustedSafeToSpend = roundMoney(Math.max(0, walk.lowestBalance - buffer));
  const originalSafe = base.safeToSpend ?? 0;
  const remainingSpendingRoom = roundMoney(originalSafe - purchaseAmount);

  let message: string;
  let affordable = false;
  if (walk.lowestBalance < 0) {
    message =
      "This purchase could cause your account to fall below $0 before your next expected income.";
  } else if (walk.lowestBalance < buffer) {
    message = "This purchase would put your projected balance below your preferred cash buffer.";
  } else if (adjustedSafeToSpend > 0 && purchaseAmount <= originalSafe) {
    affordable = true;
    message =
      "You can make this purchase and still maintain your preferred cash buffer based on your current forecast.";
  } else if (adjustedSafeToSpend > 0) {
    message = "This purchase is possible, but it would leave you with less breathing room before payday.";
    affordable = true;
  } else {
    message = "This purchase is not currently affordable within your configured cash buffer.";
  }

  return {
    affordable,
    message,
    adjustedSafeToSpend,
    adjustedLowestBalance: walk.lowestBalance,
    adjustedEndingBalance: walk.endingBalance,
    remainingSpendingRoom,
  };
}

/** @deprecated Alias for spec naming. */
export const calculateAffordability = calculateAffordabilityForecast;