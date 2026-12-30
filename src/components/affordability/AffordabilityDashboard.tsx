import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import CurrencyInput from "../CurrencyInput";
import WidgetFieldSingleDatePicker from "../WidgetFieldSingleDatePicker";
import WidgetPeriodFilter, { type PeriodOption } from "../WidgetPeriodFilter";
import {
  AFFORDABILITY_CASH_BUFFER_NOTICE,
  calculateAffordabilityForecast,
  daysInclusive,
  simulateAffordabilityPurchase,
  type AffordabilityPeriodMode,
  type AffordabilityForecastResult,
  type PurchaseSimulationResult,
} from "../../lib/affordabilityEngine";
import { formatDisplayDate, todayISO } from "../../lib/fetyCalculations";
import { formatUsd, roundMoney } from "../../lib/scheduleAmounts";
import type { FetyStore } from "../../types/fety";

const PERIOD_OPTIONS: PeriodOption<AffordabilityPeriodMode>[] = [
  { id: "next-payday", label: "Until next payday" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "custom", label: "Custom" },
];

const PERIOD_OPTIONS_MOBILE: PeriodOption<AffordabilityPeriodMode>[] = PERIOD_OPTIONS.map((opt) =>
  opt.id === "next-payday"
    ? { ...opt, label: "Payday", buttonAriaLabel: "Until next payday" }
    : opt,
);

type AffordCalcHelpId = "safe" | "daily" | "upcoming" | "protected";

function statusLabel(status: AffordabilityForecastResult["status"]): string {
  switch (status) {
    case "on-track":
      return "On track";
    case "limited":
      return "Limited spending room";
    case "below-buffer":
      return "Below cash buffer";
    case "shortfall":
      return "Potential shortfall";
    default:
      return "Incomplete information";
  }
}

function statusClass(status: AffordabilityForecastResult["status"]): string {
  switch (status) {
    case "on-track":
      return "fety-afford-status--on-track";
    case "limited":
      return "fety-afford-status--limited";
    case "below-buffer":
      return "fety-afford-status--below-buffer";
    case "shortfall":
      return "fety-afford-status--shortfall";
    default:
      return "fety-afford-status--incomplete";
  }
}

function periodCaption(mode: AffordabilityPeriodMode, forecastEnd: string): string {
  switch (mode) {
    case "next-payday":
      return "Estimated spending room until your next payday.";
    case "week":
      return "Estimated spending room through the end of this week.";
    case "month":
      return "Estimated spending room through the end of this month.";
    case "custom":
      return `Estimated spending room through ${formatDisplayDate(forecastEnd)}.`;
    default:
      return "Estimated spending room for your selected forecast period.";
  }
}

function periodKickerSuffix(mode: AffordabilityPeriodMode): string {
  switch (mode) {
    case "next-payday":
      return "Until next payday";
    case "week":
      return "This week";
    case "month":
      return "This month";
    case "custom":
      return "Custom period";
    default:
      return "";
  }
}

type StatTileTone = "clear" | "ink" | "trouble" | "later" | "positive" | "negative" | "zero";

type PurchaseRemainingTone = "positive" | "zero" | "negative";

function purchaseRemainingTone(remaining: number): PurchaseRemainingTone {
  if (remaining > 0) return "positive";
  if (remaining < 0) return "negative";
  return "zero";
}

function purchaseSimulationMessage(remaining: number, purchaseAmount: number): string {
  const amountLabel = formatUsd(purchaseAmount);
  const tone = purchaseRemainingTone(remaining);
  switch (tone) {
    case "negative":
      return `If you make this ${amountLabel} purchase, it would leave you with less breathing room before payday. Your ending balance will be negative and you will not have any safe to spend money.`;
    case "zero":
      return `You can make this ${amountLabel} purchase and still maintain your preferred cash buffer based on your current forecast. However your safe to spend amount will be zero.`;
    default:
      return `You can make this ${amountLabel} purchase and still maintain your preferred cash buffer based on your current forecast.`;
  }
}

function AffordPurchaseSimulationResult({
  simulation,
  purchaseAmount,
  onClear,
}: {
  simulation: PurchaseSimulationResult;
  purchaseAmount: number;
  onClear: () => void;
}) {
  const remainingTone = purchaseRemainingTone(simulation.remainingSpendingRoom);
  return (
    <div
      className={`fety-afford-purchase-result fety-afford-purchase-result--${remainingTone}`}
      role="status"
    >
      <p className="fety-afford-purchase-message">
        {purchaseSimulationMessage(simulation.remainingSpendingRoom, purchaseAmount)}
      </p>
      <button
        type="button"
        className="fety-afford-text-btn fety-afford-purchase-clear-btn"
        onClick={onClear}
      >
        Clear simulation
      </button>
    </div>
  );
}

function projectedEndingBalanceTone(balance: number | null): StatTileTone {
  if (balance === null) return "ink";
  if (balance > 0) return "positive";
  if (balance < 0) return "negative";
  return "zero";
}

function AffordHelpButton({
  label,
  onClick,
  className,
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`fety-afford-help-btn${className ? ` ${className}` : ""}`}
      aria-label={`How ${label} is calculated`}
      onClick={onClick}
    >
      ?
    </button>
  );
}

type StatTileProps = {
  label: string;
  value: string;
  tone?: StatTileTone;
  layout?: "default" | "ending-span";
  calcHelpId?: AffordCalcHelpId;
  onCalcHelp?: (id: AffordCalcHelpId) => void;
};

function AffordStatTile({
  label,
  value,
  tone = "ink",
  layout = "default",
  calcHelpId,
  onCalcHelp,
}: StatTileProps) {
  return (
    <div
      className={`fety-afford-stat-cell fety-afford-stat-cell--${tone}${layout === "ending-span" ? " fety-afford-stat-cell--ending-span" : ""}`}
    >
      <div className="fety-afford-stat-label-row">
        <p className="fety-afford-stat-label">{label}</p>
        {calcHelpId && onCalcHelp ? (
          <AffordHelpButton label={label} onClick={() => onCalcHelp(calcHelpId)} />
        ) : null}
      </div>
      <p className="fety-afford-stat-value">{value}</p>
    </div>
  );
}

type CalcStackOperator = "−" | "+" | "×" | "÷";

type CalcStackModel = {
  terms: string[];
  operators: CalcStackOperator[];
  result: string;
};

function AffordCalcStack({
  variant,
  model,
}: {
  variant: "symbolic" | "numeric";
  model: CalcStackModel;
}) {
  const { terms, operators, result } = model;
  return (
    <div
      className={`fety-afford-calc-stack fety-afford-calc-stack--${variant}`}
      role="math"
      aria-label={variant === "symbolic" ? "Equation" : "Equation with your forecast figures"}
    >
      {terms.map((term, index) => (
        <Fragment key={`${term}-${index}`}>
          {index > 0 ? (
            <span className="fety-afford-calc-stack-op" aria-hidden>
              {operators[index - 1]}
            </span>
          ) : null}
          <span className="fety-afford-calc-stack-term">{term}</span>
        </Fragment>
      ))}
      <span className="fety-afford-calc-stack-op fety-afford-calc-stack-op--equals" aria-hidden>
        =
      </span>
      <span className="fety-afford-calc-stack-result">{result}</span>
    </div>
  );
}

function AffordCalcHelpModal({
  title,
  forecastEndLabel,
  symbolic,
  numeric,
  unavailable,
  onClose,
}: {
  title: string;
  forecastEndLabel: string;
  symbolic: CalcStackModel;
  numeric: CalcStackModel | null;
  unavailable?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="fety-modal fety-modal--elevated" role="dialog" aria-modal="true" aria-labelledby="fety-afford-calc-title">
      <button type="button" className="fety-modal-backdrop" aria-label="Close" onClick={onClose} />
      <div className="fety-modal-panel fety-afford-calc-modal">
        <header className="fety-modal-header">
          <div>
            <h2 id="fety-afford-calc-title" className="fety-modal-title">
              {title}
            </h2>
          </div>
          <button type="button" className="fety-modal-close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <p className="fety-afford-calc-intro">This figure is calculated with the following equation:</p>
        <AffordCalcStack variant="symbolic" model={symbolic} />
        {numeric ? (
          <>
            <p className="fety-afford-calc-forecast-label">
              Your Current Forecast from today through {forecastEndLabel}
            </p>
            <AffordCalcStack variant="numeric" model={numeric} />
          </>
        ) : unavailable ? (
          <p className="fety-afford-calc-unavailable">{unavailable}</p>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

const CALC_HELP_TITLES: Record<AffordCalcHelpId, string> = {
  safe: "Safe to Spend",
  daily: "Daily Spending Limit",
  upcoming: "Upcoming Expenses",
  protected: "Protected Savings",
};

const AVG_DAYS_PER_MONTH = 30.437;

type CalcHelpContent = {
  symbolic: CalcStackModel;
  numeric: CalcStackModel | null;
  unavailable?: string;
};

export default function AffordabilityDashboard({
  store,
  onCashBufferChange,
  compact = false,
}: {
  store: FetyStore;
  onCashBufferChange?: (buffer: number | undefined) => void;
  compact?: boolean;
}) {
  const [periodMode, setPeriodMode] = useState<AffordabilityPeriodMode>("next-payday");
  const [customEndISO, setCustomEndISO] = useState(todayISO());
  const [bufferDraft, setBufferDraft] = useState(
    () =>
      store.profile.affordabilityCashBuffer != null ? String(store.profile.affordabilityCashBuffer) : "",
  );
  const [bufferEditing, setBufferEditing] = useState(
    () => store.profile.affordabilityCashBuffer == null,
  );
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const [purchaseDateISO, setPurchaseDateISO] = useState(todayISO());
  const [simulation, setSimulation] = useState<ReturnType<typeof simulateAffordabilityPurchase>>(null);
  const [calcHelpId, setCalcHelpId] = useState<AffordCalcHelpId | null>(null);

  const closeCalcHelp = useCallback(() => setCalcHelpId(null), []);
  const openCalcHelp = useCallback((id: AffordCalcHelpId) => setCalcHelpId(id), []);

  const savedBufferAmount = store.profile.affordabilityCashBuffer ?? null;

  useEffect(() => {
    if (savedBufferAmount != null) {
      setBufferDraft(String(savedBufferAmount));
    } else {
      setBufferEditing(true);
    }
  }, [savedBufferAmount]);

  const parseBufferDraft = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (trimmed === "" || !Number.isFinite(parseFloat(trimmed))) return null;
    return Math.max(0, parseFloat(trimmed));
  };

  const cashBuffer = useMemo(() => {
    if (bufferEditing) return parseBufferDraft(bufferDraft);
    return savedBufferAmount;
  }, [bufferEditing, bufferDraft, savedBufferAmount]);

  const forecast = useMemo(
    () =>
      calculateAffordabilityForecast(store, {
        periodMode,
        customEndISO: periodMode === "custom" ? customEndISO : undefined,
        cashBuffer,
      }),
    [store, periodMode, customEndISO, cashBuffer],
  );

  const forecastOptions = useMemo(
    () => ({
      periodMode,
      customEndISO: periodMode === "custom" ? customEndISO : undefined,
      cashBuffer,
    }),
    [periodMode, customEndISO, cashBuffer],
  );

  useEffect(() => {
    const amount = parseFloat(purchaseAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setSimulation(null);
      return;
    }
    setSimulation(
      simulateAffordabilityPurchase(store, amount, {
        ...forecastOptions,
        purchaseDateISO,
      }),
    );
  }, [store, purchaseAmount, purchaseDateISO, forecastOptions]);

  const safeDisplay = forecast.safeToSpend !== null ? formatUsd(forecast.safeToSpend) : "—";
  const dailyDisplay =
    forecast.dailySpendingGuide !== null ? `${formatUsd(forecast.dailySpendingGuide)}/day` : "—";
  const paydayDisplay = forecast.nextPaydayDate ? formatDisplayDate(forecast.nextPaydayDate) : "Not configured";
  const commitmentsDisplay =
    forecast.upcomingCommitments !== null ? formatUsd(forecast.upcomingCommitments) : "—";
  const protectedDisplay = forecast.protectedSavings !== null ? formatUsd(forecast.protectedSavings) : "—";
  const endingDisplay =
    forecast.projectedEndingBalance !== null ? formatUsd(forecast.projectedEndingBalance) : "—";

  const clearSimulation = () => {
    setPurchaseAmount("");
    setSimulation(null);
  };

  const persistBuffer = () => {
    const n = parseBufferDraft(bufferDraft);
    if (n === null) return;
    onCashBufferChange?.(n);
    setBufferEditing(false);
  };

  const startBufferEdit = () => {
    if (savedBufferAmount != null) {
      setBufferDraft(String(savedBufferAmount));
    }
    setBufferEditing(true);
  };

  const showCashBufferNotice = savedBufferAmount === null;
  const bufferSaveDisabled = parseBufferDraft(bufferDraft) === null;
  const forecastDays = daysInclusive(forecast.forecastStartDate, forecast.forecastEndDate);
  const goalsMonthlyContributions = useMemo(
    () =>
      roundMoney(
        (store.goals ?? []).reduce((sum, g) => sum + Math.max(0, g.monthlyContribution ?? 0), 0),
      ),
    [store.goals],
  );
  const bufferForDisplay = forecast.minimumCashBuffer ?? 0;
  const lowestDisplay =
    forecast.lowestProjectedBalance !== null ? formatUsd(forecast.lowestProjectedBalance) : "—";
  const forecastEndLabel = formatDisplayDate(forecast.forecastEndDate);

  const daysInForecastLabel =
    forecastDays === 1 ? "1 day in forecast period" : `${forecastDays} days in forecast period`;

  const calcHelpContent = useMemo((): Record<AffordCalcHelpId, CalcHelpContent> => {
    const safeSymbolic: CalcStackModel = {
      terms: ["Lowest projected balance", "Minimum cash buffer"],
      operators: ["−"],
      result: CALC_HELP_TITLES.safe,
    };

    const dailySymbolic: CalcStackModel = {
      terms: ["Safe to Spend", "Days in forecast period"],
      operators: ["÷"],
      result: CALC_HELP_TITLES.daily,
    };

    const upcomingSumLabelSymbolic = "Sum of scheduled outflows (through forecast date)";
    const upcomingSumLabelNumeric = `Sum of scheduled outflows (through ${forecastEndLabel})`;

    const upcomingSymbolic: CalcStackModel = {
      terms: [upcomingSumLabelSymbolic],
      operators: [],
      result: CALC_HELP_TITLES.upcoming,
    };

    const protectedSymbolic: CalcStackModel = {
      terms: [
        "Goal monthly contributions",
        "Days in forecast period",
        `Days in average month (${AVG_DAYS_PER_MONTH})`,
      ],
      operators: ["×", "÷"],
      result: CALC_HELP_TITLES.protected,
    };

    return {
      safe:
        forecast.lowestProjectedBalance !== null && forecast.safeToSpend !== null
          ? {
              symbolic: safeSymbolic,
              numeric: {
                terms: [lowestDisplay, formatUsd(bufferForDisplay)],
                operators: ["−"],
                result: safeDisplay,
              },
            }
          : {
              symbolic: safeSymbolic,
              numeric: null,
              unavailable: "Connect balances and scheduled activity to compute Safe to Spend.",
            },
      daily:
        forecast.dailySpendingGuide !== null && forecast.safeToSpend !== null
          ? {
              symbolic: dailySymbolic,
              numeric: {
                terms: [formatUsd(forecast.safeToSpend), daysInForecastLabel],
                operators: ["÷"],
                result: `${formatUsd(forecast.dailySpendingGuide)}/day`,
              },
            }
          : {
              symbolic: dailySymbolic,
              numeric: null,
              unavailable: "Available when Safe to Spend and your forecast period are known.",
            },
      upcoming:
        forecast.upcomingCommitments !== null
          ? {
              symbolic: upcomingSymbolic,
              numeric: {
                terms: [upcomingSumLabelNumeric],
                operators: [],
                result: commitmentsDisplay,
              },
            }
          : {
              symbolic: upcomingSymbolic,
              numeric: null,
              unavailable: "Scheduled outflows in your forecast period.",
            },
      protected:
        forecast.protectedSavings !== null
          ? {
              symbolic: protectedSymbolic,
              numeric: {
                terms: [
                  formatUsd(goalsMonthlyContributions),
                  String(forecastDays),
                  String(AVG_DAYS_PER_MONTH),
                ],
                operators: ["×", "÷"],
                result: protectedDisplay,
              },
            }
          : {
              symbolic: protectedSymbolic,
              numeric: null,
              unavailable: "Goal contributions prorated across the forecast period.",
            },
    };
  }, [
    bufferForDisplay,
    commitmentsDisplay,
    forecast.dailySpendingGuide,
    forecast.forecastEndDate,
    forecast.lowestProjectedBalance,
    forecast.safeToSpend,
    forecast.upcomingCommitments,
    forecast.protectedSavings,
    forecastDays,
    daysInForecastLabel,
    goalsMonthlyContributions,
    lowestDisplay,
    protectedDisplay,
    safeDisplay,
  ]);

  const generalWarnings = forecast.warnings.filter((w) => w !== AFFORDABILITY_CASH_BUFFER_NOTICE);
  const affordPeriodOptions = compact ? PERIOD_OPTIONS_MOBILE : PERIOD_OPTIONS;

  return (
    <div
      className={`fety-afford-dashboard${compact ? " fety-afford-dashboard--compact" : ""}`}
      aria-labelledby="fety-afford-title"
    >
      <div className="fety-afford-period-toolbar">
        <WidgetPeriodFilter
          options={affordPeriodOptions}
          value={periodMode}
          onChange={setPeriodMode}
          ariaLabel="Affordability forecast period"
          compact={compact}
          className={compact ? "fety-afford-period-pills--mobile-full" : ""}
        />
        {periodMode === "custom" ? (
          <WidgetFieldSingleDatePicker
            selectedISO={customEndISO}
            onSelect={setCustomEndISO}
            fieldLabel="Forecast through"
            minISO={todayISO()}
            menuClassName="fety-afford-date-picker fety-afford-period-date-picker fety-home-section-date-picker"
            ariaLabel="Choose forecast end date"
          />
        ) : null}
      </div>

      <section className="fety-afford-hero-tile">
        <div className="fety-afford-hero-kicker-row">
          <p id="fety-afford-title" className="fety-afford-hero-kicker">
            Safe to spend · {periodKickerSuffix(periodMode)}
          </p>
          <AffordHelpButton
            label="Safe to Spend"
            onClick={() => openCalcHelp("safe")}
            className="fety-afford-help-btn--hero"
          />
        </div>

        <div className="fety-afford-hero-body">
          <div className="fety-afford-hero-main">
            <p className="fety-afford-hero-amount" aria-live="polite">
              {safeDisplay}
            </p>
            <p className="fety-afford-hero-caption">{periodCaption(periodMode, forecast.forecastEndDate)}</p>
          </div>
          <span className={`fety-afford-status fety-afford-status--hero ${statusClass(forecast.status)}`} role="status">
            {statusLabel(forecast.status)}
          </span>
        </div>
      </section>

      {generalWarnings.length > 0 ? (
        <ul className="fety-afford-warnings">
          {generalWarnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}

      <div className="fety-afford-metrics-board fety-afford-metrics-board--3col" role="list">
        <AffordStatTile
          label="Daily spending limit"
          value={dailyDisplay}
          tone="clear"
          calcHelpId="daily"
          onCalcHelp={openCalcHelp}
        />
        <AffordStatTile label="Next payday" value={paydayDisplay} tone="ink" />
        <AffordStatTile
          label="Projected ending balance"
          value={endingDisplay}
          tone={projectedEndingBalanceTone(forecast.projectedEndingBalance)}
          layout="ending-span"
        />
        <AffordStatTile
          label="Upcoming expenses"
          value={commitmentsDisplay}
          tone="trouble"
          calcHelpId="upcoming"
          onCalcHelp={openCalcHelp}
        />
        <AffordStatTile
          label="Protected savings"
          value={protectedDisplay}
          tone="later"
          calcHelpId="protected"
          onCalcHelp={openCalcHelp}
        />
      </div>

      <section className="fety-afford-subtile" aria-labelledby="fety-afford-purchase-title">
        <h3 id="fety-afford-purchase-title" className="fety-afford-section-title">
          Try a purchase
        </h3>
        <p className="fety-afford-purchase-lede">See how a purchase could affect your spending room.</p>
        <div className="fety-afford-purchase-form">
          <div className="fety-afford-purchase-amount">
            <CurrencyInput
              value={purchaseAmount}
              onChange={setPurchaseAmount}
              placeholder="Enter purchase amount"
              aria-label="Purchase amount"
              compact
            />
          </div>
          <WidgetFieldSingleDatePicker
            selectedISO={purchaseDateISO}
            onSelect={setPurchaseDateISO}
            fieldLabel="On date"
            minISO={forecast.forecastStartDate}
            maxISO={forecast.forecastEndDate}
            menuClassName="fety-afford-date-picker fety-afford-purchase-date-picker fety-home-section-date-picker"
            ariaLabel="Choose purchase date within forecast period"
          />
        </div>
        {simulation ? (
          <AffordPurchaseSimulationResult
            simulation={simulation}
            purchaseAmount={parseFloat(purchaseAmount)}
            onClear={clearSimulation}
          />
        ) : null}
      </section>

      <section className="fety-afford-subtile fety-afford-buffer" aria-labelledby="fety-afford-buffer-title">
        <h3 id="fety-afford-buffer-title" className="fety-afford-section-title">
          Minimum cash buffer
        </h3>
        {showCashBufferNotice ? (
          <p className="fety-afford-buffer-hint">{AFFORDABILITY_CASH_BUFFER_NOTICE}</p>
        ) : null}
        {!bufferEditing && savedBufferAmount !== null ? (
          <div className="fety-afford-buffer-saved">
            <p className="fety-afford-buffer-saved-label">Amount in reserve</p>
            <div className="fety-afford-buffer-saved-row">
              <p className="fety-afford-buffer-saved-amount" aria-live="polite">
                {formatUsd(savedBufferAmount)}
              </p>
              <span className="fety-afford-buffer-saved-badge" role="status">
                Saved
              </span>
              <button type="button" className="fety-afford-buffer-edit-btn" onClick={startBufferEdit}>
                Edit
              </button>
            </div>
          </div>
        ) : (
          <label className="fety-afford-buffer-field" htmlFor="fety-afford-buffer-input">
            <div className="fety-afford-buffer-input-row">
              <CurrencyInput
                id="fety-afford-buffer-input"
                value={bufferDraft}
                onChange={setBufferDraft}
                placeholder="Set your reserve amount"
                compact
                aria-label="Minimum cash buffer"
              />
              <button
                type="button"
                className="fety-afford-save-btn"
                onClick={persistBuffer}
                disabled={bufferSaveDisabled}
              >
                Save
              </button>
            </div>
          </label>
        )}
      </section>

      {calcHelpId ? (
        <AffordCalcHelpModal
          title={CALC_HELP_TITLES[calcHelpId]}
          forecastEndLabel={forecastEndLabel}
          symbolic={calcHelpContent[calcHelpId].symbolic}
          numeric={calcHelpContent[calcHelpId].numeric}
          unavailable={calcHelpContent[calcHelpId].unavailable}
          onClose={closeCalcHelp}
        />
      ) : null}
    </div>
  );
}