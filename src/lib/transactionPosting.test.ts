import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { applyBillScheduleToStore, isScheduledTransaction, skipKeyForOccurrence } from "./billScheduling";
import { createExploreStore } from "./fetyStorage";
import { accountBalanceWithTransactions } from "./ledger";
import {
  applyPostingDefaults,
  transactionCountsInActualLedger,
  transactionLedgerDateISO,
} from "./transactionPosting";
import type { FetyStore } from "../types/fety";

function storeWithFutureExpense(): FetyStore {
  let s = createExploreStore();
  s = applyBillScheduleToStore({
    ...s,
    accounts: [
      {
        id: "cash",
        name: "Checking",
        icon: "🏦",
        kind: "asset",
        balance: 500,
        balanceAsOfISO: "2026-01-01",
      },
    ],
    transactions: [
      {
        id: "tx-future",
        dateISO: "2026-11-12",
        desc: "Utility",
        category: "Utilities",
        amount: -120,
        type: "expense",
        icon: "⚡",
        fromAccountId: "cash",
        postingStatus: "planned",
      },
    ],
  });
  return s;
}

describe("transactionPosting", () => {
  it("ledger date is always the transaction date", () => {
    const s = storeWithFutureExpense();
    const tx = s.transactions.find((t) => t.id === "tx-future")!;
    assert.equal(transactionLedgerDateISO(tx), "2026-11-12");
    assert.equal(transactionCountsInActualLedger(tx), true);
  });

  it("future dated txs do not change today's account balance", () => {
    const s = storeWithFutureExpense();
    assert.equal(accountBalanceWithTransactions(s, "cash"), 500);
    assert.equal(accountBalanceWithTransactions(s, "cash", "2026-11-12"), 380);
  });

  it("applyPostingDefaults is a no-op", () => {
    const input = applyPostingDefaults({
      desc: "Coffee",
      amount: 5,
      type: "expense",
      category: "Food",
      dateISO: "2020-01-01",
    });
    assert.equal(input.postingStatus, undefined);
  });

  it("does not duplicate scheduled income after moving the occurrence to another day", () => {
    let s = applyBillScheduleToStore({
      ...createExploreStore(),
      profile: {
        displayName: "Alex",
        email: "",
        currency: "USD",
        startingBalance: 0,
        balanceAsOfISO: "2026-01-01",
      },
      incomeStreams: [
        {
          id: "i1",
          name: "Paycheck",
          amount: 2000,
          dueDay: 1,
          frequency: "monthly",
          category: "Income",
          icon: "💵",
        },
      ],
      transactions: [],
    });
    const original = s.transactions.find((t) => t.scheduledItemId === "i1" && t.dateISO === "2026-01-01");
    assert.ok(original);

    const skipped = [
      skipKeyForOccurrence("income", "i1", "2026-01-01"),
      skipKeyForOccurrence("income", "i1", "2026-01-08"),
    ];
    const manual = {
      id: "tx-move",
      dateISO: "2026-01-08",
      desc: "Paycheck",
      category: "Paycheck",
      amount: 2000,
      type: "deposit" as const,
      icon: "💵",
      scheduledItemKind: "income" as const,
      scheduledItemId: "i1",
    };
    s = applyBillScheduleToStore({
      ...s,
      transactions: [
        ...s.transactions.filter((t) => !isScheduledTransaction(t.id)),
        manual,
      ],
      skippedScheduledOccurrences: skipped,
    });

    assert.equal(
      s.transactions.some((t) => t.dateISO === "2026-01-01" && t.desc === "Paycheck"),
      false,
    );
    assert.equal(s.transactions.some((t) => t.dateISO === "2026-01-08" && t.amount === 2000), true);
  });
});