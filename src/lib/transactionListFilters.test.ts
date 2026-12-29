import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareTransactionListDateISO, groupTransactionsByDateISO } from "./transactionListFilters";
import type { Transaction } from "../types/fety";

function txn(dateISO: string, id = dateISO): Transaction {
  return {
    id,
    dateISO,
    desc: "Test",
    category: "Other",
    amount: -1,
    type: "expense",
    icon: "·",
  };
}

describe("compareTransactionListDateISO", () => {
  const today = "2026-06-15";

  it("orders past dates newest first", () => {
    assert.ok(compareTransactionListDateISO("2026-06-14", "2026-06-10", today) < 0);
    assert.ok(compareTransactionListDateISO("2026-06-10", "2026-06-14", today) > 0);
  });

  it("puts future dates after past and today", () => {
    assert.ok(compareTransactionListDateISO("2026-06-20", "2026-06-14", today) > 0);
    assert.ok(compareTransactionListDateISO("2026-06-15", "2026-06-20", today) < 0);
  });

  it("orders future dates soonest first within the future section", () => {
    assert.ok(compareTransactionListDateISO("2026-06-20", "2026-07-01", today) < 0);
    assert.ok(compareTransactionListDateISO("2026-07-01", "2026-06-20", today) > 0);
  });
});

describe("groupTransactionsByDateISO", () => {
  it("groups with past newest first then future ascending", () => {
    const today = "2026-06-15";
    const rows = groupTransactionsByDateISO(
      [txn("2026-06-01"), txn("2026-06-14"), txn("2026-06-15"), txn("2026-07-01"), txn("2026-06-20")],
      today,
    ).map(([iso]) => iso);
    assert.deepEqual(rows, ["2026-06-15", "2026-06-14", "2026-06-01", "2026-06-20", "2026-07-01"]);
  });
});