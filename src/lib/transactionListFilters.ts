import type { FetyTransactionType, Transaction } from "../types/fety";

function typeFiltersDiffer(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return true;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.some((v, i) => v !== sb[i]);
}

export function transactionMatchesTypeFilters(
  t: Transaction,
  typeFilters: string[],
  transactionTypes: FetyTransactionType[],
): boolean {
  if (typeFilters.length === 0) return true;
  const tt = transactionTypes.find((x) => x.id === t.type);
  return typeFilters.some((f) => f === tt?.name || f === t.type);
}
import { todayISO } from "./fetyCalculations";

/** Empty = all transaction types. Values are type display names from `FetyTransactionType.name`. */
export type TransactionListFilterState = {
  typeFilters: string[];
  accountFilter: string;
  dateRangeStartISO: string;
  dateRangeEndISO: string;
  categoryFilter: string;
  includeFutureDates: boolean;
};

export function defaultTransactionListFilters(initialAccountId?: string | null): TransactionListFilterState {
  return {
    typeFilters: [],
    accountFilter: initialAccountId && initialAccountId !== "all" ? initialAccountId : "all",
    dateRangeStartISO: "",
    dateRangeEndISO: "",
    categoryFilter: "all",
    includeFutureDates: true,
  };
}

/** Past and today (newest first), then future dates (soonest first at the bottom). */
export function compareTransactionListDateISO(a: string, b: string, today: string): number {
  const aFuture = a > today;
  const bFuture = b > today;
  if (aFuture !== bFuture) return aFuture ? 1 : -1;
  if (aFuture) return a.localeCompare(b);
  return b.localeCompare(a);
}

export function groupTransactionsByDateISO(
  transactions: Transaction[],
  today?: string,
): [string, Transaction[]][] {
  const asOf = today ?? todayISO();
  const byDateISO = new Map<string, Transaction[]>();
  for (const t of transactions) {
    const list = byDateISO.get(t.dateISO);
    if (list) list.push(t);
    else byDateISO.set(t.dateISO, [t]);
  }
  return [...byDateISO.entries()].sort(([a], [b]) => compareTransactionListDateISO(a, b, asOf));
}

export function transactionListFiltersActive(
  filters: TransactionListFilterState,
  baseline?: TransactionListFilterState,
): boolean {
  const base = baseline ?? defaultTransactionListFilters();
  return (
    typeFiltersDiffer(filters.typeFilters, base.typeFilters) ||
    filters.accountFilter !== base.accountFilter ||
    filters.dateRangeStartISO !== base.dateRangeStartISO ||
    filters.dateRangeEndISO !== base.dateRangeEndISO ||
    filters.categoryFilter !== base.categoryFilter ||
    filters.includeFutureDates !== base.includeFutureDates
  );
}

export function filterTransactionsList(
  transactions: Transaction[],
  filters: TransactionListFilterState,
  options: {
    transactionTypes: FetyTransactionType[];
    earliestDateISO?: string;
    today?: string;
  },
): Transaction[] {
  const today = options.today ?? todayISO();
  return transactions.filter((t) => {
    if (options.earliestDateISO && t.dateISO < options.earliestDateISO) return false;
    if (filters.accountFilter !== "all" && t.fromAccountId !== filters.accountFilter && t.toAccountId !== filters.accountFilter) {
      return false;
    }
    if (!transactionMatchesTypeFilters(t, filters.typeFilters, options.transactionTypes)) return false;
    if (filters.dateRangeStartISO && filters.dateRangeEndISO) {
      if (t.dateISO < filters.dateRangeStartISO || t.dateISO > filters.dateRangeEndISO) return false;
    } else if (
      !filters.dateRangeStartISO &&
      !filters.dateRangeEndISO &&
      !filters.includeFutureDates &&
      t.dateISO > today
    ) {
      return false;
    }
    if (filters.categoryFilter !== "all" && t.category !== filters.categoryFilter) return false;
    return true;
  });
}
