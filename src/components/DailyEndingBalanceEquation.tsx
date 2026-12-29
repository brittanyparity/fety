import { useId, useMemo, useState } from "react";
import { calDayBalanceColor } from "../lib/calendarUi";
import {
  accountBalanceAsOfISO,
  accountBalanceProjectedThrough,
  formatAccountBalanceDisplay,
  isDebtAccount,
  netWorthEndOfDay,
} from "../lib/ledger";
import { formatUsd } from "../lib/scheduleAmounts";
import type { FetyStore } from "../types/fety";

const usdFull = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

function EquationChevron({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 14 14"
      fill="none"
      className={
        open ? "fety-cal-ending-equation-chevron fety-cal-ending-equation-chevron--open" : "fety-cal-ending-equation-chevron"
      }
      aria-hidden
    >
      <path d="M3 5l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function DailyEndingBalanceEquation({
  store,
  dateISO,
  label,
  amount,
  hasData,
  dayEndBalance,
}: {
  store: FetyStore;
  dateISO: string;
  label: string;
  amount: number;
  hasData: boolean;
  dayEndBalance: number;
}) {
  const [open, setOpen] = useState(false);
  const breakdownId = useId();
  const accounts = store.accounts;

  const rows = useMemo(() => {
    return [...accounts]
      .filter((a) => dateISO >= accountBalanceAsOfISO(a, store))
      .sort((a, b) => {
        const da = isDebtAccount(a) ? 1 : 0;
        const db = isDebtAccount(b) ? 1 : 0;
        if (da !== db) return da - db;
        return a.name.localeCompare(b.name);
      })
      .map((a) => ({
        account: a,
        balance: accountBalanceProjectedThrough(store, a.id, dateISO),
      }));
  }, [accounts, store, dateISO]);

  const totals = useMemo(() => netWorthEndOfDay(store, dateISO), [store, dateISO]);
  const pending = accounts.filter((a) => dateISO < accountBalanceAsOfISO(a, store));
  const canExpand = accounts.length > 0;
  const amountColor = calDayBalanceColor(amount, dayEndBalance);

  return (
    <div className={`fety-cal-ending-equation${open ? " fety-cal-ending-equation--open" : ""}`}>
      {open && canExpand ? (
        <div id={breakdownId} className="fety-cal-ending-equation-stack">
          {rows.length === 0 && pending.length > 0 ? (
            <p className="fety-cal-ending-equation-muted">
              No accounts active on this date yet. Earliest balance as of{" "}
              {pending
                .map((a) => accountBalanceAsOfISO(a, store))
                .sort()[0]}
              .
            </p>
          ) : null}
          {rows.map(({ account, balance }) => {
            const debt = isDebtAccount(account);
            return (
              <div key={account.id} className="fety-cal-ending-equation-line">
                <span className="fety-cal-ending-equation-name">
                  {account.icon} {account.name}
                </span>
                <span
                  className={`fety-cal-ending-equation-amt-wrap${debt ? " fety-cal-ending-equation-amt-wrap--debt" : ""}`}
                >
                  <span className="fety-cal-ending-equation-op">{debt ? "−" : "+"}</span>
                  <span className="fety-cal-ending-equation-amt">
                    {formatAccountBalanceDisplay(account, balance)}
                  </span>
                </span>
              </div>
            );
          })}
          {Math.abs(totals.unlinkedNet) > 0.005 ? (
            <div className="fety-cal-ending-equation-line">
              <span className="fety-cal-ending-equation-name">Not on an account</span>
              <span className="fety-cal-ending-equation-amt-wrap">
                <span className="fety-cal-ending-equation-op">{totals.unlinkedNet >= 0 ? "+" : "−"}</span>
                <span className="fety-cal-ending-equation-amt">{formatUsd(Math.abs(totals.unlinkedNet))}</span>
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="fety-home-cal-period-bal-row fety-cal-ending-equation-footer">
        <span className="fety-home-cal-period-bal-label">{label}</span>
        <div className="fety-cal-ending-equation-footer-end">
          {canExpand ? (
            <button
              type="button"
              className="fety-cal-ending-equation-toggle"
              aria-expanded={open}
              aria-controls={breakdownId}
              onClick={() => setOpen((v) => !v)}
            >
              <EquationChevron open={open} />
              <span>Net worth</span>
            </button>
          ) : null}
          <p className="fety-home-cal-period-balance fety-cal-ending-equation-total" style={{ color: amountColor }}>
            {hasData ? usdFull(amount) : "—"}
          </p>
        </div>
      </div>

    </div>
  );
}