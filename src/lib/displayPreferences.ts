import type { UserProfile } from "../types/fety";

/** Short date order for charts and compact UI. */
export type DateFormatStyle = "mdy" | "dmy";

/** Stored for future distance/weight formatting. */
export type UnitSystem = "us" | "metric";

export const DATE_FORMAT_OPTIONS: { value: DateFormatStyle; label: string }[] = [
  { value: "mdy", label: "MM/DD (US)" },
  { value: "dmy", label: "DD/MM" },
];

export const UNIT_SYSTEM_OPTIONS: { value: UnitSystem; label: string }[] = [
  { value: "us", label: "US customary" },
  { value: "metric", label: "Metric" },
];

export const COMMON_CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR", "MXN"] as const;

export function dateFormatStyleFromProfile(profile?: Pick<UserProfile, "dateFormat">): DateFormatStyle {
  return profile?.dateFormat === "dmy" ? "dmy" : "mdy";
}

export function unitSystemFromProfile(profile?: Pick<UserProfile, "unitSystem">): UnitSystem {
  return profile?.unitSystem === "metric" ? "metric" : "us";
}

export function profileCurrency(profile?: Pick<UserProfile, "currency">): string {
  const code = profile?.currency?.trim().toUpperCase();
  return code && /^[A-Z]{3}$/.test(code) ? code : "USD";
}

/** Category axis / compact numeric dates from YYYY-MM-DD. */
export function formatChartAxisDate(dateISO: string, style: DateFormatStyle = "mdy"): string {
  const d = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateISO;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return style === "dmy" ? `${day}/${month}` : `${month}/${day}`;
}

export function formatCurrency(amount: number, currencyCode: string, digits = 2): string {
  const code = currencyCode?.trim().toUpperCase() || "USD";
  const safeCode = /^[A-Z]{3}$/.test(code) ? code : "USD";
  const noFraction = safeCode === "JPY";
  const fractionDigits = noFraction ? 0 : digits;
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

export function formatProfileCurrency(amount: number, profile?: Pick<UserProfile, "currency">, digits = 2): string {
  return formatCurrency(amount, profileCurrency(profile), digits);
}