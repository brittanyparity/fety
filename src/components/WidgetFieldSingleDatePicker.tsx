import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import CalendarMiniMonth, { noonDate } from "./CalendarMiniMonth";
import { dateToISOLocal } from "../lib/fetyCalculations";

const PANEL_WIDTH = 280;
const PANEL_EST_HEIGHT = 320;

function formatSingleLabel(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function isoToNoon(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return noonDate(y, m - 1, d);
}

function isIsoInBounds(iso: string, minISO?: string, maxISO?: string): boolean {
  if (minISO && iso < minISO) return false;
  if (maxISO && iso > maxISO) return false;
  return true;
}

export default function WidgetFieldSingleDatePicker({
  selectedISO,
  onSelect,
  fieldLabel = "Through",
  endingBalanceForDate,
  menuClassName = "",
  ariaLabel = "Choose date",
  minISO,
  maxISO,
}: {
  selectedISO: string;
  onSelect: (dateISO: string) => void;
  fieldLabel?: string;
  endingBalanceForDate?: (dateISO: string) => number;
  menuClassName?: string;
  ariaLabel?: string;
  /** Inclusive minimum selectable date (YYYY-MM-DD). */
  minISO?: string;
  /** Inclusive maximum selectable date (YYYY-MM-DD). */
  maxISO?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});
  const label = useMemo(() => formatSingleLabel(selectedISO), [selectedISO]);
  const focusDate = useMemo(() => isoToNoon(selectedISO), [selectedISO]);
  const [viewYear, setViewYear] = useState(focusDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(focusDate.getMonth());
  const alignPanelEnd = menuClassName.includes("fety-afford-purchase-date-picker");

  const updatePanelPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const margin = 8;
    const panelWidth = Math.min(PANEL_WIDTH, window.innerWidth - margin * 2);
    let left = alignPanelEnd ? rect.right - panelWidth : rect.left;
    left = Math.max(margin, Math.min(left, window.innerWidth - panelWidth - margin));
    let top = rect.bottom + 6;
    if (top + PANEL_EST_HEIGHT > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - PANEL_EST_HEIGHT - 6);
    }
    setPanelStyle({
      position: "fixed",
      top,
      left,
      width: panelWidth,
      zIndex: 10050,
    });
  }, [alignPanelEnd]);

  useEffect(() => {
    if (!open) return;
    setViewYear(focusDate.getFullYear());
    setViewMonth(focusDate.getMonth());
  }, [open, focusDate]);

  useEffect(() => {
    if (!open) return;
    updatePanelPosition();
    window.addEventListener("resize", updatePanelPosition);
    window.addEventListener("scroll", updatePanelPosition, true);
    return () => {
      window.removeEventListener("resize", updatePanelPosition);
      window.removeEventListener("scroll", updatePanelPosition, true);
    };
  }, [open, updatePanelPosition]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const handleDaySelect = (d: Date) => {
    const iso = dateToISOLocal(d);
    if (!isIsoInBounds(iso, minISO, maxISO)) return;
    onSelect(iso);
    setOpen(false);
  };

  const panel =
    open ? (
      <div
        ref={panelRef}
        style={panelStyle}
        className="fety-cal-period-menu-panel fety-txn-date-range-panel fety-widget-date-filter-panel fety-widget-date-filter-panel--portaled"
      >
        <div className="fety-cal-period-picker fety-txn-date-range-picker" role="dialog" aria-label={ariaLabel}>
          <div className="fety-cal-period-range">
            <CalendarMiniMonth
              viewYear={viewYear}
              viewMonth={viewMonth}
              focusDate={focusDate}
              rangeStart={null}
              rangeEnd={null}
              rangePreviewEnd={null}
              rangeMode={false}
              endingBalanceForDate={endingBalanceForDate}
              onViewMonthChange={(y, m) => {
                setViewYear(y);
                setViewMonth(m);
              }}
              onSelectDay={handleDaySelect}
              onHoverDay={() => {}}
              minISO={minISO}
              maxISO={maxISO}
            />
          </div>
        </div>
      </div>
    ) : null;

  return (
    <div
      ref={rootRef}
      className={`fety-txn-date-range-menu fety-widget-date-filter-menu${menuClassName ? ` ${menuClassName}` : ""}`}
    >
      <span className="fety-widget-account-filter fety-widget-date-filter">
        <span className="fety-label">{fieldLabel}</span>
        <button
          ref={triggerRef}
          type="button"
          className="fety-widget-date-filter-trigger"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={ariaLabel}
        >
          <span className="fety-widget-date-filter-trigger-text">{label}</span>
        </button>
      </span>
      {panel ? createPortal(panel, document.body) : null}
    </div>
  );
}