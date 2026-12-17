import type { FetyStore, Transaction } from "../types/fety";
import { isScheduledTransaction } from "./billScheduling";
import { storePayloadForPersist } from "./fetyStorage";

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportTransactionsCsv(store: FetyStore): void {
  const accountName = (id?: string) => store.accounts.find((a) => a.id === id)?.name ?? "";
  const rows: string[][] = [
    ["date", "description", "amount", "type", "category", "account", "status", "id"],
  ];
  const txns = [...store.transactions].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  for (const t of txns) {
    if (isScheduledTransaction(t.id)) continue;
    rows.push([
      t.dateISO,
      t.desc,
      String(t.amount),
      t.type,
      t.category,
      accountName(t.fromAccountId),
      t.postingStatus ?? "",
      t.id,
    ]);
  }
  const csv = rows.map((r) => r.map((c) => csvEscape(c)).join(",")).join("\n");
  const stamp = new Date().toISOString().slice(0, 10);
  downloadTextFile(`fety-transactions-${stamp}.csv`, csv, "text/csv;charset=utf-8");
}

export function exportFullBackupJson(store: FetyStore): void {
  const payload = storePayloadForPersist(store);
  const json = JSON.stringify(payload, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  downloadTextFile(`fety-backup-${stamp}.json`, json, "application/json;charset=utf-8");
}

export function readBackupJsonFile(file: File): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.onload = () => {
      try {
        resolve(JSON.parse(String(reader.result)));
      } catch {
        reject(new Error("That file is not valid JSON."));
      }
    };
    reader.readAsText(file);
  });
}

export function exportSpendingSummaryCsv(store: FetyStore): void {
  const byCategory = new Map<string, number>();
  for (const t of store.transactions) {
    if (isScheduledTransaction(t.id)) continue;
    if (t.amount >= 0) continue;
    const key = t.category || "Uncategorized";
    byCategory.set(key, (byCategory.get(key) ?? 0) + Math.abs(t.amount));
  }
  const rows = [["category", "total_spent"]];
  [...byCategory.entries()]
    .sort((a, b) => b[1] - a[1])
    .forEach(([cat, total]) => rows.push([cat, total.toFixed(2)]));
  const csv = rows.map((r) => r.map((c) => csvEscape(c)).join(",")).join("\n");
  const stamp = new Date().toISOString().slice(0, 10);
  downloadTextFile(`fety-spending-by-category-${stamp}.csv`, csv, "text/csv;charset=utf-8");
}