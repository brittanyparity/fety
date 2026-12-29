import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  UNLINKED_FUNDS_CHART_ID,
  allCashSelectionIds,
  isAllCashSelection,
} from "./balanceChartAccounts";
import { chartBalanceOnDate } from "./fetyCalculations";
import type { FetyStore } from "../types/fety";

function minimalStore(overrides: Partial<FetyStore> = {}): FetyStore {
  return {
    version: 1,
    onboardingCompleted: true,
    profile: {
      displayName: "Test",
      email: "t@test.com",
      currency: "USD",
      startingBalance: 100,
      balanceAsOfISO: "2026-01-01",
    },
    categories: [],
    transactions: [
      {
        id: "t1",
        dateISO: "2026-01-15",
        desc: "Unassigned income",
        amount: 50,
        type: "income",
        category: "Income",
        icon: "💰",
      },
    ],
    bills: [],
    goals: [],
    accounts: [
      {
        id: "a1",
        name: "Checking",
        type: "checking",
        balance: 200,
        icon: "🏦",
        balanceAsOfISO: "2026-01-01",
      },
    ],
    messages: [],
    pinnedWidgets: [],
    typeIcons: {} as FetyStore["typeIcons"],
    ...overrides,
  };
}

describe("all cash selection", () => {
  it("includes unorganized funds pseudo-id", () => {
    const ids = allCashSelectionIds(["a1", "a2"]);
    assert.deepEqual(ids, ["a1", "a2", UNLINKED_FUNDS_CHART_ID]);
  });

  it("isAllCashSelection requires every account and unlinked", () => {
    const accounts = [{ id: "a1" }, { id: "a2" }];
    assert.equal(
      isAllCashSelection(accounts, new Set(allCashSelectionIds(["a1", "a2"]))),
      true,
    );
    assert.equal(isAllCashSelection(accounts, new Set(["a1", "a2"])), false);
    assert.equal(
      isAllCashSelection(accounts, new Set([UNLINKED_FUNDS_CHART_ID, "a1"])),
      false,
    );
  });
});

describe("balance chart unlinked funds", () => {
  it("chartBalanceOnDate returns only unlinked net when unlinked pseudo-id is selected alone", () => {
    const store = minimalStore();
    const bal = chartBalanceOnDate(store, "2026-01-20", [UNLINKED_FUNDS_CHART_ID]);
    assert.equal(bal, 50);
  });
});