import type { BillFrequency, IncomeFrequency } from "../types/fety";

/** UI-only everyday cadence; stored as weekly or monthly on the recurring item. */
export type EverydayFrequency = BillFrequency | "weekday";

export function roundMoney(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100) / 100;
}

/** Convert a scheduled amount into an approximate monthly total. */
export function monthlyFromFrequency(
  amount: number,
  frequency: IncomeFrequency | EverydayFrequency,
): number {
  if (!Number.isFinite(amount) || amount === 0) return 0;
  switch (frequency) {
    case "weekly":
      return roundMoney((amount * 52) / 12);
    case "biweekly":
      return roundMoney((amount * 26) / 12);
    case "quarterly":
      return roundMoney(amount / 3);
    case "semimonthly":
      return roundMoney(amount * 2);
    case "weekday":
      return roundMoney((amount * 5 * 52) / 12);
    case "monthly":
    default:
      return roundMoney(amount);
  }
}

export function formatUsd(amount: number, digits = 2, currency = "USD"): string {
  const code = currency?.trim().toUpperCase() || "USD";
  const safeCode = /^[A-Z]{3}$/.test(code) ? code : "USD";
  const fractionDigits = safeCode === "JPY" ? 0 : digits;
  let formatted: string;
  try {
    formatted = Math.abs(amount).toLocaleString(undefined, {
      style: "currency",
      currency: safeCode,
      maximumFractionDigits: fractionDigits,
      minimumFractionDigits: fractionDigits,
    });
  } catch {
    formatted = Math.abs(amount).toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    });
  }
  return amount < 0 ? `−${formatted}` : formatted;
}

/** Map a weekday-style everyday draft onto a stored bill frequency + amount. */
export function everydayToStoredSchedule(
  amount: number,
  frequency: EverydayFrequency,
): { amount: number; frequency: BillFrequency } {
  if (frequency === "weekday") {
    return { amount: amount * 5, frequency: "weekly" };
  }
  if (frequency === "semimonthly") {
    return { amount, frequency: "monthly" };
  }
  return { amount, frequency };
}