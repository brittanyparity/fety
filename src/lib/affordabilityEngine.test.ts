import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { FetyStore } from "../types/fety";
import {
  buildFutureDailyNetFlows,
  calculateAffordabilityForecast,
  simulateAffordabilityPurchase,
  walkDailyBalances,
} from "./affordabilityEngine";
import { applyBillScheduleToStore } from "./billScheduling";
import { todayISO } from "./fetyCalculations";

function baseStore(overrides: Partial<FetyStore> = {}): FetyStore {
  return {
    version: 1,
    onboardingCompleted: true,
    profile: {
      displayName: "Test",
      email: "",
      currency: "USD",
      startingBalance: 2000,
      balanceAsOfISO: "2020-01-01",
    },
    categories: [],
    transactions: [],
    bills: [],
    incomeStreams: [],
    recurringTransactions: [],
    goals: [],
    accounts: [],
    messages: [],
    pinnedWidgets: [],
    typeIcons: { expense: "💸", income: "💵", transfer: "↔️", bill: "📄" },
    ...overrides,
  };
}

describe("affordabilityEngine", () => {
  it("expense before payday yields safe to spend $0 (test 2)", () => {
    const today = todayISO();
    const tomorrow = new Date(`${today}T12:00:00`);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowISO = tomorrow.toISOString().slice(0, 10);
    const paycheck = new Date(`${today}T12:00:00`);
    paycheck.setDate(paycheck.getDate() + 3);
    const paycheckISO = paycheck.toISOString().slice(0, 10);

    const store = baseStore({
      profile: { ...baseStore().profile, startingBalance: 1000, balanceAsOfISO: "2020-01-01" },
      transactions: [
        {
          id: "rent",
          dateISO: tomorrowISO,
          desc: "Rent",
          category: "Housing",
          amount: -900,
          type: "bill",
          icon: "🏠",
        },
        {
          id: "pay",
          dateISO: paycheckISO,
          desc: "Paycheck",
          category: "Income",
          amount: 2000,
          type: "income",
          icon: "💵",
        },
      ],
    });

    const flows = buildFutureDailyNetFlows(store, today, paycheckISO);
    const walk = walkDailyBalances(1000, today, paycheckISO, flows);
    assert.equal(walk.lowestBalance, 100);

    const result = calculateAffordabilityForecast(store, {
      periodMode: "custom",
      customEndISO: paycheckISO,
      cashBuffer: 100,
    });
    assert.equal(result.safeToSpend, 0);
    assert.ok(result.status === "limited" || result.status === "below-buffer");
  });

  it("negative projected ending balance yields shortfall status (test 3)", () => {
    const today = todayISO();
    const end = new Date(`${today}T12:00:00`);
    end.setDate(end.getDate() + 7);
    const endISO = end.toISOString().slice(0, 10);

    const store = baseStore({
      profile: { ...baseStore().profile, startingBalance: 500, balanceAsOfISO: "2020-01-01" },
      transactions: [
        {
          id: "big",
          dateISO: endISO,
          desc: "Bill",
          category: "Utilities",
          amount: -800,
          type: "expense",
          icon: "⚡",
        },
      ],
    });

    const result = calculateAffordabilityForecast(store, {
      periodMode: "custom",
      customEndISO: endISO,
      cashBuffer: 100,
    });
    assert.equal(result.safeToSpend, 0);
    assert.equal(result.status, "shortfall");
    assert.ok((result.projectedEndingBalance ?? 0) < 0);
  });

  it("hypothetical purchase does not change base safe to spend (test 6)", () => {
    const today = todayISO();
    const end = new Date(`${today}T12:00:00`);
    end.setDate(end.getDate() + 14);
    const endISO = end.toISOString().slice(0, 10);
    const store = baseStore({
      profile: { ...baseStore().profile, startingBalance: 2000, balanceAsOfISO: "2020-01-01" },
    });

    const base = calculateAffordabilityForecast(store, {
      periodMode: "custom",
      customEndISO: endISO,
      cashBuffer: 0,
    });
    const sim = simulateAffordabilityPurchase(store, 200, {
      periodMode: "custom",
      customEndISO: endISO,
      cashBuffer: 0,
    });
    assert.ok(sim);
    const baseAgain = calculateAffordabilityForecast(store, {
      periodMode: "custom",
      customEndISO: endISO,
      cashBuffer: 0,
    });
    assert.equal(base.safeToSpend, baseAgain.safeToSpend);
    assert.ok(sim.adjustedSafeToSpend <= (base.safeToSpend ?? 0));
  });

  it("includes budget bills in upcoming commitments when they fall in the forecast window", () => {
    const today = todayISO();
    const due = new Date(`${today}T12:00:00`);
    due.setDate(due.getDate() + 2);
    const end = new Date(`${today}T12:00:00`);
    end.setDate(end.getDate() + 14);
    const endISO = end.toISOString().slice(0, 10);

    const raw = baseStore({
      bills: [
        {
          id: "rent",
          name: "Rent",
          category: "Housing",
          amount: 475,
          dueDay: due.getDate(),
          frequency: "monthly",
          icon: "🏠",
        },
      ],
    });
    const store = applyBillScheduleToStore(raw);

    const result = calculateAffordabilityForecast(store, {
      periodMode: "custom",
      customEndISO: endISO,
      cashBuffer: 0,
    });
    assert.equal(result.upcomingCommitments, 475);
  });

  it("returns incomplete when no balance source", () => {
    const store = baseStore({
      profile: { ...baseStore().profile, startingBalance: 0, balanceAsOfISO: undefined },
    });
    delete (store as { accounts?: FetyStore["accounts"] }).accounts;
    const result = calculateAffordabilityForecast(store, { cashBuffer: 50 });
    assert.equal(result.status, "incomplete");
    assert.equal(result.safeToSpend, null);
  });
});