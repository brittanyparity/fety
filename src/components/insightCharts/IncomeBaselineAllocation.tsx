import { baselineIncomeBudgetSlices } from "../../views/InsightsBriefing";
import type { FinancialAnalysis } from "../../types/analysis";
import { formatUsd } from "../../lib/scheduleAmounts";

export default function IncomeBaselineAllocation({ analysis }: { analysis: FinancialAnalysis }) {
  const income = Math.max(0, analysis.expectedMonthlyIncome);
  const slices = baselineIncomeBudgetSlices(analysis);

  if (income <= 0.005 || slices.length === 0) {
    return (
      <p className="fety-income-baseline-empty">
        Add income streams and budget items in setup to see how your plan divides monthly income.
      </p>
    );
  }

  return (
    <div className="fety-income-baseline-panel">
      <p className="fety-income-baseline-meta">
        Baseline monthly income <strong>{formatUsd(income)}</strong> — shares from your budget setup.
      </p>
      <div className="fety-income-baseline-stack" aria-hidden>
        {slices.map((s) => (
          <span
            key={s.name}
            className="fety-income-baseline-stack-seg"
            style={{ width: `${Math.max(s.pct, s.amount > 0 ? 1 : 0)}%`, background: s.fill }}
          />
        ))}
      </div>
      <ul className="fety-income-baseline-list">
        {slices.map((s) => (
          <li key={s.name} className="fety-income-baseline-row">
            <span className="fety-income-baseline-swatch" style={{ background: s.fill }} aria-hidden />
            <div className="fety-income-baseline-row-text">
              <span className="fety-income-baseline-name">{s.name}</span>
              <span className="fety-income-baseline-amount">
                {formatUsd(s.amount)}
                <span className="fety-income-baseline-pct">{s.pct}%</span>
              </span>
            </div>
            <div className="fety-income-baseline-row-bar" aria-hidden>
              <span className="fety-income-baseline-row-fill" style={{ width: `${s.pct}%`, background: s.fill }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}