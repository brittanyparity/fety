import { isZeroEndingBalance } from "../lib/calendarUi";
import { netWorthTotals } from "../lib/ledger";
import type { FetyStore } from "../types/fety";
import { formatUsd } from "../lib/scheduleAmounts";

export default function NetWorthSummarySidebar({ store }: { store: FetyStore }) {
  const totals = netWorthTotals(store);
  const netAtZero = isZeroEndingBalance(totals.net);
  const assetShare = totals.net > 0 ? Math.round((totals.assets / totals.net) * 100) : 100;

  return (
    <aside className="fety-networth-summary-aside">
      <h2 className="fety-networth-summary-aside-title">Summary</h2>
      <dl className="fety-networth-summary-aside-list">
        <div>
          <dt>Total assets</dt>
          <dd>{formatUsd(totals.assets)}</dd>
        </div>
        <div>
          <dt>Total liabilities</dt>
          <dd>{formatUsd(totals.debts)}</dd>
        </div>
        <div>
          <dt>Net worth</dt>
          <dd className="fety-networth-summary-aside-net">{formatUsd(totals.net)}</dd>
        </div>
      </dl>
      <div className="fety-networth-summary-aside-bar" aria-hidden>
        <span
          className={`fety-networth-summary-aside-bar-fill${netAtZero ? " fety-networth-summary-aside-bar-fill--zero" : ""}`}
          style={{ width: `${assetShare}%` }}
        />
      </div>
      <p className="fety-networth-summary-aside-hint">Cash &amp; assets vs debt balances on file.</p>
    </aside>
  );
}