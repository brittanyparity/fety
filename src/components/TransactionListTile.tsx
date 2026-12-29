import { flowForTransactionType } from "../lib/transactionTypes";
import { formatTransactionCategoryTypeLines, formatTransactionDetailLine, transactionListPrimaryTitle } from "../lib/ledger";
import type { FetyStore, Transaction } from "../types/fety";

const usd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

export default function TransactionListTile({
  transaction,
  store,
  onEdit,
  onDelete,
  layout = "card",
}: {
  transaction: Transaction;
  store: FetyStore;
  onEdit: () => void;
  onDelete?: () => void;
  /** `table` matches the desktop Transactions page (single-line amount + actions). */
  layout?: "card" | "table";
}) {
  const meta = formatTransactionCategoryTypeLines(transaction, store);
  const title = transactionListPrimaryTitle(transaction, store);
  const flow = flowForTransactionType(store, transaction.type);
  const amountColor =
    flow === "transfer" ? "var(--ink-2)" : transaction.amount >= 0 ? "var(--clear-dk)" : "var(--trouble-dk)";
  const amountText =
    flow === "transfer"
      ? usd(Math.abs(transaction.amount))
      : `${transaction.amount >= 0 ? "+" : ""}${usd(transaction.amount)}`;

  if (layout === "table") {
    const detail = formatTransactionDetailLine(transaction, store);
    const subtitle = [meta.subtitle, detail].filter(Boolean).join(" · ");

    return (
      <div className="fety-txn-row">
        <div className="fety-txn-row-icon" aria-hidden>
          {transaction.icon}
        </div>
        <div className="fety-txn-row-body">
          <p className="fety-txn-row-title">{title}</p>
          {subtitle ? <p className="fety-txn-row-meta">{subtitle}</p> : null}
        </div>
        <div className="fety-txn-row-trailing">
          <span className="fety-txn-row-amt" style={{ color: amountColor }}>
            {amountText}
          </span>
          <div className="fety-txn-row-list-actions">
            <div className="fety-txn-row-list-actions-primary">
              <button type="button" className="fety-txn-row-action-btn" onClick={onEdit}>
                Edit
              </button>
              {onDelete ? (
                <button type="button" className="fety-txn-row-action-btn" onClick={onDelete}>
                  Delete
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <li className="fety-mobile-txn-row">
      <span className="fety-mobile-txn-icon" aria-hidden>
        {transaction.icon}
      </span>
      <div className="fety-mobile-txn-text">
        <p className="fety-mobile-txn-title">{title}</p>
        <p className="fety-mobile-txn-meta">{meta.subtitle}</p>
      </div>
      <div className="fety-txn-row-trailing">
        <span className="fety-txn-row-amt" style={{ color: amountColor }}>
          {amountText}
        </span>
        <div className="fety-txn-row-list-actions">
          <div className="fety-txn-row-list-actions-primary">
            <button type="button" className="fety-mobile-link-btn" onClick={onEdit}>
              Edit
            </button>
            {onDelete ? (
              <button type="button" className="fety-mobile-link-btn fety-mobile-link-btn--danger" onClick={onDelete}>
                Delete
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}