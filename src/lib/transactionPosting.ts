import { isScheduledTransaction } from "./billScheduling";
import type { AddTransactionInput, Transaction } from "../types/fety";

/** @deprecated Balances use transaction date only; kept for stored data compatibility. */
export type TransactionPostingStatus = "planned" | "completed";

export function normalizePostingStatus(
  status: TransactionPostingStatus | undefined,
): TransactionPostingStatus {
  return status ?? "completed";
}

export function resolveManualPostingStatus(t: Pick<Transaction, "postingStatus" | "dateISO">): TransactionPostingStatus {
  return normalizePostingStatus(t.postingStatus);
}

export function isManualStoredTransaction(t: Transaction): boolean {
  return !isScheduledTransaction(t.id);
}

/** Calendar / list date (when the user expects the activity). */
export function transactionDisplayDateISO(t: Transaction): string {
  return t.dateISO;
}

/** Date that counts toward balances (always the transaction date). */
export function transactionLedgerDateISO(t: Transaction): string {
  return t.dateISO;
}

/** Included in totals through a given date (posting status no longer gates ledger). */
export function transactionCountsInActualLedger(_t: Transaction): boolean {
  return true;
}

export function transactionCountsInProjectedLedger(t: Transaction, throughISO: string): boolean {
  return transactionLedgerDateISO(t) <= throughISO;
}

export function filterTransactionsForLedger(
  transactions: Transaction[],
  throughISO: string,
  _mode: "actual" | "projected",
): Transaction[] {
  return transactions.filter((t) => transactionLedgerDateISO(t) <= throughISO);
}

export function defaultPostingStatusForNewTransaction(_dateISO: string): TransactionPostingStatus {
  return "completed";
}

export function applyPostingDefaults(input: AddTransactionInput): AddTransactionInput {
  return input;
}