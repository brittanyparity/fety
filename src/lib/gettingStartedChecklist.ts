import type { FetyStore } from "../types/fety";
import { isScheduledTransaction } from "./billScheduling";
import { getDeviceSyncCode } from "./deviceSync/syncRoom";

export type GettingStartedItem = {
  id: string;
  label: string;
  detail: string;
  done: boolean;
  /** Optional page id for “Go there” links */
  page?: "budget" | "spending" | "goals" | "dashboard" | "networth";
};

export function buildGettingStartedChecklist(store: FetyStore): GettingStartedItem[] {
  const manualTxns = store.transactions.filter((t) => !isScheduledTransaction(t.id));
  const hasFlexible =
    store.categories.some((c) => c.monthlyBudget > 0) ||
    store.categories.filter((c) => c.name.trim().toLowerCase() !== "housing").length > 0;
  const hasFixed =
    (store.bills?.length ?? 0) > 0 ||
    (store.incomeStreams?.length ?? 0) > 0 ||
    (store.recurringTransactions?.length ?? 0) > 0;
  const syncLinked = Boolean(getDeviceSyncCode());

  return [
    {
      id: "setup",
      label: "Finish setup",
      detail: "Walk through the opening steps so your dashboard reflects your real plan.",
      done: store.onboardingCompleted,
      page: "dashboard",
    },
    {
      id: "flexible",
      label: "Add flexible budget items",
      detail: "Set monthly caps for everyday categories (groceries, fun, etc.).",
      done: hasFlexible,
      page: "budget",
    },
    {
      id: "fixed",
      label: "Add fixed budget items",
      detail: "Enter bills, paychecks, and other recurring money in and out.",
      done: hasFixed,
      page: "budget",
    },
    {
      id: "transaction",
      label: "Log a transaction",
      detail: "Record spending or income so balances and insights stay current.",
      done: manualTxns.length > 0,
      page: "spending",
    },
    {
      id: "goal",
      label: "Create a savings goal",
      detail: "Track progress toward something you are building toward.",
      done: store.goals.length > 0,
      page: "goals",
    },
    {
      id: "accounts",
      label: "Set up accounts",
      detail: "Add checking, savings, or debt accounts for net worth and assignments.",
      done: store.accounts.length >= 1,
      page: "networth",
    },
    {
      id: "sync",
      label: "Link another device (optional)",
      detail: "Use a sync code so phone and computer share the same planner.",
      done: syncLinked,
      page: undefined,
    },
  ];
}

export function gettingStartedProgress(items: GettingStartedItem[]): { done: number; total: number; pct: number } {
  const required = items.filter((i) => i.id !== "sync");
  const done = required.filter((i) => i.done).length;
  const total = required.length;
  return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}