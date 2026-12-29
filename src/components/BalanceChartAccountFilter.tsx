import { useEffect, useMemo, useRef, useState } from "react";
import {
  UNLINKED_FUNDS_CHART_ID,
  UNLINKED_FUNDS_CHART_LABEL,
  allCashSelectionIds,
  isAllCashSelection,
} from "../lib/balanceChartAccounts";
import type { Account } from "../types/fety";

function countSelectedAccounts(accounts: Account[], selectedIds: Set<string>): number {
  return accounts.filter((a) => selectedIds.has(a.id)).length;
}

function selectionLabel(accounts: Account[], selectedIds: Set<string>): string {
  const hasUnlinked = selectedIds.has(UNLINKED_FUNDS_CHART_ID);
  if (accounts.length === 0) return hasUnlinked ? UNLINKED_FUNDS_CHART_LABEL : "All Cash";
  const count = countSelectedAccounts(accounts, selectedIds);
  if (count === 0 && hasUnlinked) return UNLINKED_FUNDS_CHART_LABEL;
  if (count === 0) return "No Accounts Selected";
  if (count === accounts.length) return "All Cash";
  if (count === 1 && !hasUnlinked) {
    const a = accounts.find((acc) => selectedIds.has(acc.id));
    return a ? `${a.icon} ${a.name}` : "1 Account";
  }
  return `${count} Accounts Selected`;
}

export default function BalanceChartAccountFilter({
  accounts,
  selectedIds,
  onChange,
  compact = false,
  showFieldLabel = true,
  className = "",
}: {
  accounts: Account[];
  selectedIds: Set<string>;
  onChange: (ids: Set<string>) => void;
  compact?: boolean;
  showFieldLabel?: boolean;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const label = useMemo(() => selectionLabel(accounts, selectedIds), [accounts, selectedIds]);
  const selectedCount = countSelectedAccounts(accounts, selectedIds);
  const allSelected = isAllCashSelection(accounts, selectedIds);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const toggleAccount = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  };

  const toggleUnlinked = () => {
    const next = new Set(selectedIds);
    if (next.has(UNLINKED_FUNDS_CHART_ID)) next.delete(UNLINKED_FUNDS_CHART_ID);
    else next.add(UNLINKED_FUNDS_CHART_ID);
    onChange(next);
  };

  const toggleAll = () => {
    if (allSelected) onChange(new Set());
    else onChange(new Set(allCashSelectionIds(accounts.map((a) => a.id))));
  };

  if (accounts.length === 0) {
    return (
      <div
        className={`fety-balance-chart-account-menu fety-balance-chart-account-menu--empty${className ? ` ${className}` : ""}`}
      >
        <span className="fety-balance-chart-account-dropdown-btn fety-balance-chart-account-dropdown-btn--static">
          <span className="fety-balance-chart-account-dropdown-label">All Cash</span>
        </span>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={`fety-balance-chart-account-menu${compact ? " fety-balance-chart-account-menu--compact" : ""}${className ? ` ${className}` : ""}`}
    >
      {!compact && showFieldLabel ? (
        <span className="fety-label fety-balance-chart-account-field-label">Accounts</span>
      ) : null}
      <button
        type="button"
        className="fety-balance-chart-account-dropdown-btn"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={compact || !showFieldLabel ? `Accounts, ${label}` : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="fety-balance-chart-account-dropdown-label">{label}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden
          className={`fety-balance-chart-account-dropdown-caret${open ? " fety-balance-chart-account-dropdown-caret--open" : ""}`}
        >
          <path
            d="M3 4.5 6 7.5 9 4.5"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open ? (
        <div className="fety-balance-chart-account-panel" role="listbox" aria-label="Accounts to include in chart">
          <label className="fety-balance-chart-account-option fety-balance-chart-account-option--all">
            <input type="checkbox" checked={allSelected} onChange={toggleAll} />
            <span>All Cash</span>
          </label>
          <ul className="fety-balance-chart-account-list">
            {accounts.map((a) => (
              <li key={a.id}>
                <label className="fety-balance-chart-account-option">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(a.id)}
                    onChange={() => toggleAccount(a.id)}
                  />
                  <span>
                    {a.icon} {a.name}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <label className="fety-balance-chart-account-option fety-balance-chart-account-option--unlinked">
            <input
              type="checkbox"
              checked={selectedIds.has(UNLINKED_FUNDS_CHART_ID)}
              onChange={toggleUnlinked}
            />
            <span>{UNLINKED_FUNDS_CHART_LABEL}</span>
          </label>
        </div>
      ) : null}
    </div>
  );
}