import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mobileHomeSectionOrder,
  mobileInsightsSectionOrder,
  moveItemInOrder,
  normalizeMobileSectionOrder,
} from "./mobileSectionOrder";

describe("mobileSectionOrder", () => {
  it("moveItemInOrder moves an item between indices", () => {
    assert.deepEqual(moveItemInOrder(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
    assert.deepEqual(moveItemInOrder(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
  });

  it("normalizeMobileSectionOrder merges saved order with defaults", () => {
    assert.deepEqual(
      normalizeMobileSectionOrder(["upcoming", "day"], ["day", "notes", "glance", "upcoming"] as const),
      ["upcoming", "day", "notes", "glance"],
    );
  });

  it("mobileInsightsSectionOrder can omit accounts", () => {
    assert.deepEqual(mobileInsightsSectionOrder({}, { includeAccounts: false }), [
      "affordability",
      "spending",
      "income",
    ]);
    assert.deepEqual(mobileHomeSectionOrder({ mobileHomeSectionOrder: ["notes", "day"] }), ["notes", "day", "glance", "upcoming"]);
  });
});