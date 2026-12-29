import type { Bill, IncomeStream, RecurringScheduleBase, RecurringTransaction } from "../types/fety";
import { incomeOccurrencesInRange, occurrencesInRange } from "./billScheduling";
import { dateToISOLocal } from "./fetyCalculations";
import { roundMoney } from "./scheduleAmounts";

/** Month-to-date window for budget progress: 1st of month through focus day (or month end). */
export function calendarMonthThroughBounds(ref: Date): {
  startISO: string;
  throughISO: string;
  start: Date;
  through: Date;
} {
  const start = new Date(ref.getFullYear(), ref.getMonth(), 1, 12, 0, 0, 0);
  const monthEnd = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 12, 0, 0, 0);
  const focusISO = dateToISOLocal(ref);
  const focusDate = new Date(`${focusISO}T12:00:00`);
  const through = monthEnd.getTime() > focusDate.getTime() ? focusDate : monthEnd;
  return { startISO: dateToISOLocal(start), throughISO: dateToISOLocal(through), start, through };
}

/** First and last calendar day of the month containing `ref` (local time). */
export function calendarMonthBounds(ref: Date): { start: Date; end: Date } {
  const start = new Date(ref.getFullYear(), ref.getMonth(), 1, 12, 0, 0, 0);
  const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 12, 0, 0, 0);
  return { start, end };
}

export function scheduledAmountInCalendarMonth(
  item: Pick<RecurringScheduleBase, "amount" | "dueDay" | "frequency">,
  ref: Date,
): number {
  const { start, end } = calendarMonthBounds(ref);
  const dates = occurrencesInRange(item, start, end);
  return roundMoney(dates.length * Math.abs(item.amount));
}

/** Scheduled amount for occurrences in the focus month through the selected day (budget progress). */
export function scheduledAmountThroughDayInMonth(
  item: Pick<RecurringScheduleBase, "amount" | "dueDay" | "frequency">,
  ref: Date,
): number {
  const { startISO, throughISO, start, through } = calendarMonthThroughBounds(ref);
  const dates = occurrencesInRange(item, start, through).filter(
    (iso) => iso >= startISO && iso <= throughISO,
  );
  return roundMoney(dates.length * Math.abs(item.amount));
}

export function incomeScheduledAmountInCalendarMonth(stream: IncomeStream, ref: Date): number {
  const { start, end } = calendarMonthBounds(ref);
  const dates = incomeOccurrencesInRange(stream, start, end);
  return roundMoney(dates.length * Math.abs(stream.amount));
}

export function incomeScheduledAmountThroughDayInMonth(stream: IncomeStream, ref: Date): number {
  const { startISO, throughISO, start, through } = calendarMonthThroughBounds(ref);
  const dates = incomeOccurrencesInRange(stream, start, through).filter(
    (iso) => iso >= startISO && iso <= throughISO,
  );
  return roundMoney(dates.length * Math.abs(stream.amount));
}

export function billsScheduledTotalInMonth(bills: Bill[], ref: Date): number {
  return roundMoney(bills.reduce((s, b) => s + scheduledAmountInCalendarMonth(b, ref), 0));
}

export function incomeScheduledTotalInMonth(streams: IncomeStream[], ref: Date): number {
  return roundMoney(streams.reduce((s, st) => s + incomeScheduledAmountInCalendarMonth(st, ref), 0));
}

export function recurringScheduledTotalInMonth(items: RecurringTransaction[], ref: Date): number {
  return roundMoney(items.reduce((s, r) => s + scheduledAmountInCalendarMonth(r, ref), 0));
}

export function billsScheduledThroughDayInMonth(bills: Bill[], ref: Date): number {
  return roundMoney(bills.reduce((s, b) => s + scheduledAmountThroughDayInMonth(b, ref), 0));
}

export function incomeScheduledThroughDayInMonth(streams: IncomeStream[], ref: Date): number {
  return roundMoney(streams.reduce((s, st) => s + incomeScheduledAmountThroughDayInMonth(st, ref), 0));
}

export function recurringScheduledThroughDayInMonth(items: RecurringTransaction[], ref: Date): number {
  return roundMoney(items.reduce((s, r) => s + scheduledAmountThroughDayInMonth(r, ref), 0));
}

/** ISO bounds for the Monday–Sunday week containing `ref` (matches computeSummary). */
export function weekRangeISO(ref: Date): { startISO: string; endISO: string } {
  const x = new Date(ref);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  x.setHours(12, 0, 0, 0);
  const startISO = dateToISOLocal(x);
  const end = new Date(x);
  end.setDate(end.getDate() + 6);
  return { startISO, endISO: dateToISOLocal(end) };
}

export function isoInInclusiveRange(iso: string, startISO: string, endISO: string): boolean {
  return iso >= startISO && iso <= endISO;
}
