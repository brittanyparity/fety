import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { syncCodeInviteUrl, syncCodeShareClipboardText } from "./syncCodeInvite";
import { parseSyncCodeFromText } from "./syncRoom";

describe("parseSyncCodeFromText", () => {
  it("accepts a plain formatted code", () => {
    assert.equal(parseSyncCodeFromText("abcd-1234"), "ABCD-1234");
  });

  it("extracts code from legacy share text", () => {
    const blob = [
      "My Fety sync code: WXYZ-5678",
      "",
      "On your other device, open Fety and enter this code on the welcome screen.",
    ].join("\n");
    assert.equal(parseSyncCodeFromText(blob), "WXYZ-5678");
  });

  it("extracts code from labeled paste without hyphen", () => {
    assert.equal(parseSyncCodeFromText("sync code: hjkm3344"), "HJKM-3344");
  });
});

describe("syncCodeInviteUrl", () => {
  it("puts normalized code in query param", () => {
    const url = new URL(syncCodeInviteUrl("abcd-1234", "https://app.example"));
    assert.equal(url.searchParams.get("fety_sync"), "ABCD1234");
  });
});

describe("syncCodeShareClipboardText", () => {
  it("starts with formatted sync code title", () => {
    const body = syncCodeShareClipboardText("3nnk-79cz", "http://localhost:5190");
    assert.ok(body.startsWith("FETY SYNC CODE: 3NNK-79CZ\n"));
    assert.ok(body.includes("http://localhost:5190/?fety_sync=3NNK79CZ"));
  });
});