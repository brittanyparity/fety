import { normalizeCalendarNotes } from "./calendarNotes";
import type { FetyStore } from "../types/fety";

/** Max items users can have while `exploreMode` is on (including seeded demo data). */
export const EXPLORE_DEMO_LIMITS = {
  transactions: 10,
  accounts: 2,
  calendarNotes: 5,
  budgetCategories: 6,
  goals: 3,
  bills: 4,
  incomeStreams: 2,
  recurringTransactions: 2,
} as const;

export type ExploreDemoLimitKey = keyof typeof EXPLORE_DEMO_LIMITS;

const RESOURCE_LABELS: Record<ExploreDemoLimitKey, string> = {
  transactions: "transactions",
  accounts: "accounts",
  calendarNotes: "calendar notes",
  budgetCategories: "budget categories",
  goals: "goals",
  bills: "bills",
  incomeStreams: "income sources",
  recurringTransactions: "recurring items",
};

export function countCalendarNotesTotal(store: FetyStore): number {
  const byDay = normalizeCalendarNotes(store.calendarNotes);
  return Object.values(byDay).reduce((sum, day) => sum + day.length, 0);
}

export function exploreDemoCount(store: FetyStore, key: ExploreDemoLimitKey): number {
  switch (key) {
    case "transactions":
      return store.transactions.length;
    case "accounts":
      return store.accounts.length;
    case "calendarNotes":
      return countCalendarNotesTotal(store);
    case "budgetCategories":
      return store.categories.length;
    case "goals":
      return store.goals.length;
    case "bills":
      return store.bills.length;
    case "incomeStreams":
      return (store.incomeStreams ?? []).length;
    case "recurringTransactions":
      return (store.recurringTransactions ?? []).length;
    default:
      return 0;
  }
}

export function canAddExploreDemoItem(store: FetyStore, key: ExploreDemoLimitKey): boolean {
  if (!store.exploreMode) return true;
  return exploreDemoCount(store, key) < EXPLORE_DEMO_LIMITS[key];
}

export function exploreDemoLimitMessage(key: ExploreDemoLimitKey): string {
  const max = EXPLORE_DEMO_LIMITS[key];
  const label = RESOURCE_LABELS[key];
  return `Demo limit: up to ${max} ${label}. Use Get started to build your own planner.`;
}

/** Trim default demo seed so users can still add a few items within caps. */
export function applyExploreDemoSeedCaps(store: FetyStore): FetyStore {
  return {
    ...store,
    exploreMode: true,
    transactions: store.transactions.slice(0, EXPLORE_DEMO_LIMITS.transactions),
    accounts: store.accounts.slice(0, EXPLORE_DEMO_LIMITS.accounts),
    categories: store.categories.slice(0, EXPLORE_DEMO_LIMITS.budgetCategories),
    goals: store.goals.slice(0, EXPLORE_DEMO_LIMITS.goals),
    bills: store.bills.slice(0, EXPLORE_DEMO_LIMITS.bills),
    incomeStreams: (store.incomeStreams ?? []).slice(0, EXPLORE_DEMO_LIMITS.incomeStreams),
    recurringTransactions: (store.recurringTransactions ?? []).slice(0, EXPLORE_DEMO_LIMITS.recurringTransactions),
  };
}