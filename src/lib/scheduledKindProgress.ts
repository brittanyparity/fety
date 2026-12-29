import type { Bill, FetyStore, IncomeStream, RecurringTransaction, ScheduledItemKind, Transaction } from "../types/fety";
import { parseScheduledTransactionId } from "./billScheduling";
import { balanceAsOfISO } from "./fetyCalculations";
import {
  billsScheduledThroughDayInMonth,
  billsScheduledTotalInMonth,
  calendarMonthThroughBounds,
  incomeScheduledAmountInCalendarMonth,
  incomeScheduledAmountThroughDayInMonth,
  incomeScheduledThroughDayInMonth,
  incomeScheduledTotalInMonth,
  recurringScheduledThroughDayInMonth,
  recurringScheduledTotalInMonth,
  scheduledAmountInCalendarMonth,
  scheduledAmountThroughDayInMonth,
} from "./scheduleMonthTotals";
import { flowForTransactionType } from "./transactionTypes";

export type ScheduledKindProgressRow = {
  kind: ScheduledItemKind;
  label: string;
  icon: string;
  /** Planned total for the full calendar month (all scheduled occurrences). */
  monthlyScheduled: number;
  /** Scheduled amount in this month through the focus day (calendar / schedule views — not budget progress). */
  monthActual: number;
  /** Posted transactions in the month through the focus day (for spent rollups). */
  monthRecorded: number;
};

export type ScheduledItemProgressRow = {
  id: string;
  kind: ScheduledItemKind;
  name: string;
  icon: string;
  monthlyScheduled: number;
  monthRecorded: number;
};

const SCHEDULED_REMAINING_EPS = 0.005;

/** Full-month plan satisfied by recorded transactions (not inferred from due dates). */
export function isScheduledCaughtUp(monthlyScheduled: number, remaining: number, over: boolean): boolean {
  return monthlyScheduled > 0 && !over && remaining <= SCHEDULED_REMAINING_EPS;
}

/** Budget / at-a-glance progress: bars and “left” use ledger totals vs full-month plan. */
export function scheduledKindDisplayMetrics(row: {
  monthlyScheduled: number;
  monthRecorded: number;
}): {
  monthRecorded: number;
  monthlyScheduled: number;
  remaining: number;
  over: boolean;
  budgetUsedPct: number;
  budgetLeft: number;
} {
  const { monthlyScheduled, monthRecorded } = row;
  const over = monthlyScheduled > 0 && monthRecorded > monthlyScheduled;
  const remaining = Math.max(0, monthlyScheduled - monthRecorded);
  const budgetUsedPct =
    monthlyScheduled > 0 ? Math.min(100, Math.round((monthRecorded / monthlyScheduled) * 100)) : monthRecorded > 0 ? 100 : 0;
  return {
    monthRecorded,
    monthlyScheduled,
    remaining,
    over,
    budgetUsedPct,
    budgetLeft: monthlyScheduled - monthRecorded,
  };
}

/** Right-side summary on dashboard fixed progress rows. */
export function scheduledProgressHeadLabel(
  kind: ScheduledItemKind,
  monthlyScheduled: number,
  over: boolean,
  remaining: number,
  formatUsd: (n: number) => string,
): string {
  if (monthlyScheduled <= 0 && remaining <= 0) return "—";
  if (monthlyScheduled <= 0) return formatUsd(Math.max(0, -remaining));
  if (over) {
    return kind === "income"
      ? `${formatUsd(Math.abs(remaining))} over plan`
      : `${formatUsd(Math.abs(remaining))} over`;
  }
  if (kind === "income") return `${formatUsd(Math.max(0, remaining))} to earn`;
  if (isScheduledCaughtUp(monthlyScheduled, remaining, over)) return "PAID";
  if (kind === "bill") return `${formatUsd(Math.max(0, remaining))} to pay`;
  return `${formatUsd(Math.max(0, remaining))} left`;
}

/** Footer line on Budget scheduled-kind tiles. */
export function scheduledProgressFootLabel(
  kind: ScheduledItemKind,
  monthlyScheduled: number,
  monthRecorded: number,
  formatUsd: (n: number) => string,
  progressSoFarLabel: string,
): string {
  const { over, remaining } = scheduledKindDisplayMetrics({ monthlyScheduled, monthRecorded });
  if (monthlyScheduled <= 0 && monthRecorded <= 0) return "Nothing scheduled";
  if (monthlyScheduled <= 0) return `${formatUsd(monthRecorded)} ${progressSoFarLabel}`;
  if (over) {
    return kind === "income"
      ? `${formatUsd(monthRecorded - monthlyScheduled)} over plan`
      : `${formatUsd(monthRecorded - monthlyScheduled)} over schedule`;
  }
  if (kind === "income") return `${formatUsd(remaining)} left to earn this month`;
  if (isScheduledCaughtUp(monthlyScheduled, remaining, over)) return "PAID";
  if (kind === "bill") return `${formatUsd(remaining)} left due this month`;
  return `${formatUsd(remaining)} left scheduled this month`;
}

function monthWindow(ref: Date): { startISO: string; throughISO: string } {
  const bounds = calendarMonthThroughBounds(ref);
  return { startISO: bounds.startISO, throughISO: bounds.throughISO };
}

function transactionKind(t: Transaction): ScheduledItemKind | null {
  if (t.scheduledItemKind) return t.scheduledItemKind;
  return parseScheduledTransactionId(t.id)?.kind ?? null;
}

function inMonthWindow(t: Transaction, startISO: string, throughISO: string, asOfISO: string): boolean {
  return t.dateISO >= asOfISO && t.dateISO >= startISO && t.dateISO <= throughISO;
}

function transactionMatchesScheduledItem(t: Transaction, kind: ScheduledItemKind, itemId: string): boolean {
  if (t.scheduledItemKind === kind && t.scheduledItemId === itemId) return true;
  const parsed = parseScheduledTransactionId(t.id);
  return parsed?.kind === kind && parsed.sourceId === itemId;
}

function monthRecordedAmountForTransaction(
  store: Pick<FetyStore, "transactionTypes" | "typeIcons">,
  kind: ScheduledItemKind,
  t: Transaction,
): number {
  const flow = flowForTransactionType(store as FetyStore, t.type);
  if (kind === "income") {
    if (flow === "income") return Math.abs(t.amount);
    return 0;
  }
  if (flow === "expense" || flow === "transfer") return Math.abs(t.amount);
  return 0;
}

function monthRecordedForKind(
  store: Pick<FetyStore, "transactions" | "profile" | "transactionTypes" | "typeIcons">,
  kind: ScheduledItemKind,
  ref: Date,
): number {
  const { startISO, throughISO } = monthWindow(ref);
  const asOf = balanceAsOfISO(store as FetyStore);
  let total = 0;
  for (const t of store.transactions) {
    if (!inMonthWindow(t, startISO, throughISO, asOf)) continue;
    if (transactionKind(t) !== kind) continue;
    total += monthRecordedAmountForTransaction(store, kind, t);
  }
  return total;
}

function monthRecordedForItem(
  store: Pick<FetyStore, "transactions" | "profile" | "transactionTypes" | "typeIcons">,
  kind: ScheduledItemKind,
  itemId: string,
  ref: Date,
): number {
  const { startISO, throughISO } = monthWindow(ref);
  const asOf = balanceAsOfISO(store as FetyStore);
  let total = 0;
  for (const t of store.transactions) {
    if (!inMonthWindow(t, startISO, throughISO, asOf)) continue;
    if (!transactionMatchesScheduledItem(t, kind, itemId)) continue;
    total += monthRecordedAmountForTransaction(store, kind, t);
  }
  return total;
}

export function computeScheduledKindProgress(
  store: Pick<
    FetyStore,
    "transactions" | "profile" | "transactionTypes" | "typeIcons" | "bills" | "incomeStreams" | "recurringTransactions"
  >,
  ref = new Date(),
): ScheduledKindProgressRow[] {
  const bills = store.bills ?? [];
  const incomeStreams = store.incomeStreams ?? [];
  const recurringTransactions = store.recurringTransactions ?? [];

  return [
    {
      kind: "bill",
      label: "Bills",
      icon: "📄",
      monthlyScheduled: billsScheduledTotalInMonth(bills, ref),
      monthActual: billsScheduledThroughDayInMonth(bills, ref),
      monthRecorded: monthRecordedForKind(store, "bill", ref),
    },
    {
      kind: "income",
      label: "Income",
      icon: "💵",
      monthlyScheduled: incomeScheduledTotalInMonth(incomeStreams, ref),
      monthActual: incomeScheduledThroughDayInMonth(incomeStreams, ref),
      monthRecorded: monthRecordedForKind(store, "income", ref),
    },
    {
      kind: "recur",
      label: "Recurring",
      icon: "🔄",
      monthlyScheduled: recurringScheduledTotalInMonth(recurringTransactions, ref),
      monthActual: recurringScheduledThroughDayInMonth(recurringTransactions, ref),
      monthRecorded: monthRecordedForKind(store, "recur", ref),
    },
  ];
}

function itemRowsForBills(
  store: Pick<FetyStore, "transactions" | "profile" | "transactionTypes" | "typeIcons" | "bills">,
  ref: Date,
): ScheduledItemProgressRow[] {
  return (store.bills ?? []).map((b) => ({
    id: b.id,
    kind: "bill" as const,
    name: b.name,
    icon: b.icon,
    monthlyScheduled: scheduledAmountInCalendarMonth(b, ref),
    monthRecorded: monthRecordedForItem(store, "bill", b.id, ref),
  }));
}

function itemRowsForIncome(
  store: Pick<FetyStore, "transactions" | "profile" | "transactionTypes" | "typeIcons" | "incomeStreams">,
  ref: Date,
): ScheduledItemProgressRow[] {
  return (store.incomeStreams ?? []).map((s) => ({
    id: s.id,
    kind: "income" as const,
    name: s.name,
    icon: s.icon,
    monthlyScheduled: incomeScheduledAmountInCalendarMonth(s, ref),
    monthRecorded: monthRecordedForItem(store, "income", s.id, ref),
  }));
}

function itemRowsForRecurring(
  store: Pick<FetyStore, "transactions" | "profile" | "transactionTypes" | "typeIcons" | "recurringTransactions">,
  ref: Date,
): ScheduledItemProgressRow[] {
  return (store.recurringTransactions ?? []).map((r) => ({
    id: r.id,
    kind: "recur" as const,
    name: r.name,
    icon: r.icon,
    monthlyScheduled: scheduledAmountInCalendarMonth(r, ref),
    monthRecorded: monthRecordedForItem(store, "recur", r.id, ref),
  }));
}

export function computeScheduledItemProgressForKind(
  store: Pick<
    FetyStore,
    "bills" | "incomeStreams" | "recurringTransactions" | "transactions" | "profile" | "transactionTypes" | "typeIcons"
  >,
  kind: ScheduledItemKind,
  ref = new Date(),
): ScheduledItemProgressRow[] {
  if (kind === "bill") return itemRowsForBills(store, ref);
  if (kind === "income") return itemRowsForIncome(store, ref);
  return itemRowsForRecurring(store, ref);
}