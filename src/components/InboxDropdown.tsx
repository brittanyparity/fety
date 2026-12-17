import { useEffect, useMemo, useRef, useState } from "react";
import { resolveInsightTipSlots } from "../lib/insightTips";
import ThingsToTryList from "./ThingsToTryList";
import type { FinancialAnalysis, FetyActionTarget } from "../types/analysis";
import type { FetyStore } from "../types/fety";

function TipsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path
        d="M9 2.25a4.75 4.75 0 0 0-2.36 8.88v1.12a.75.75 0 0 0 .75.75h3.22a.75.75 0 0 0 .75-.75v-1.12A4.75 4.75 0 0 0 9 2.25Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M7.5 14.25h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M8.25 11.25c0-1.1.9-2 1.75-2s1.75.9 1.75 2"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function InboxDropdown({
  store,
  analysis,
  onOpenInbox,
  onAction,
  onMarkDone,
  onArchive,
}: {
  store: FetyStore;
  analysis: FinancialAnalysis;
  onOpenInbox: (tipId?: string) => void;
  onAction: (action: FetyActionTarget) => void;
  onMarkDone: (tipId: string) => void;
  onArchive: (tipId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const slots = useMemo(
    () => resolveInsightTipSlots(store, analysis),
    [store, analysis, store.insightTipProgress],
  );

  const pendingCount = useMemo(() => slots.filter((s) => !s.done).length, [slots]);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 180);
  };

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  useEffect(() => () => clearCloseTimer(), []);

  const handleAction = (action: FetyActionTarget) => {
    onAction(action);
    setOpen(false);
  };

  const openMessage = (tipId: string) => {
    onOpenInbox(tipId);
    setOpen(false);
  };

  return (
    <div
      className="fety-nav-suggestions-wrap"
      ref={wrapRef}
      onMouseEnter={() => {
        clearCloseTimer();
        setOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        title="Tips"
        aria-label={pendingCount > 0 ? `Tips, ${pendingCount} new` : "Tips"}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          clearCloseTimer();
          onOpenInbox();
          setOpen(false);
        }}
        className={`fety-nav-suggestions${open ? " fety-nav-suggestions-open" : ""}`}
      >
        <TipsIcon />
        {pendingCount > 0 ? <span className="fety-nav-suggestions-dot" aria-hidden /> : null}
      </button>
      {open ? (
        <div
          className="fety-nav-suggestions-menu"
          role="dialog"
          aria-label="Tips preview"
          onMouseEnter={clearCloseTimer}
          onMouseLeave={scheduleClose}
        >
          <div className="fety-nav-suggestions-menu-head">
            <p className="fety-nav-suggestions-menu-title">Tips</p>
            <button
              type="button"
              className="fety-nav-suggestions-menu-all"
              onClick={() => {
                onOpenInbox();
                setOpen(false);
              }}
            >
              View all
            </button>
          </div>
          {slots.length === 0 ? (
            <p className="fety-nav-suggestions-empty">No messages right now — check back after you add more money details.</p>
          ) : (
            <ThingsToTryList
              layout="menu"
              slots={slots}
              onSelectMessage={openMessage}
              onAction={handleAction}
              onMarkDone={onMarkDone}
              onArchive={onArchive}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
