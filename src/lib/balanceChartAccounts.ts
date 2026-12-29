/** Pseudo id for balance-chart multi-select (not a Net Worth account). */
export const UNLINKED_FUNDS_CHART_ID = "fety:unlinked-funds";

export const UNLINKED_FUNDS_CHART_LABEL = "Unorganized Funds";

export function splitBalanceChartAccountIds(accountIds: readonly string[]): {
  realIds: string[];
  includeUnlinked: boolean;
} {
  const includeUnlinked = accountIds.includes(UNLINKED_FUNDS_CHART_ID);
  const realIds = accountIds.filter((id) => id !== UNLINKED_FUNDS_CHART_ID);
  return { realIds, includeUnlinked };
}

export function isUnlinkedFundsChartId(id: string): boolean {
  return id === UNLINKED_FUNDS_CHART_ID;
}

/** Real account ids plus unorganized funds — the full "All Cash" chart selection. */
export function allCashSelectionIds(realAccountIds: readonly string[]): string[] {
  return [...realAccountIds, UNLINKED_FUNDS_CHART_ID];
}

export function isAllCashSelection(
  accounts: readonly { id: string }[],
  selectedIds: ReadonlySet<string>,
): boolean {
  if (accounts.length === 0) return false;
  if (!selectedIds.has(UNLINKED_FUNDS_CHART_ID)) return false;
  return accounts.every((a) => selectedIds.has(a.id));
}