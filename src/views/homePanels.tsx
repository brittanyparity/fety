import { useEffect, useMemo, useState } from "react";
import { listSavedCalendarNotes, type SavedCalendarNoteRow } from "../lib/calendarNotes";
import { todayISO } from "../lib/fetyCalculations";
import { buildUpcomingExpenses } from "../lib/insightsUpcoming";
import { formatUsd } from "../lib/scheduleAmounts";
import type { FetyActionTarget } from "../types/analysis";
import type { FetyStore } from "../types/fety";

function formatDueDay(dateISO: string, ref = new Date()): string {
  const due = new Date(`${dateISO}T12:00:00`);
  const anchor = new Date(ref);
  anchor.setHours(12, 0, 0, 0);
  const diffDays = Math.round((due.getTime() - anchor.getTime()) / 86400000);
  const label = due.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (diffDays === 0) return `Today · ${label}`;
  if (diffDays === 1) return `Tomorrow · ${label}`;
  if (diffDays > 1 && diffDays <= 7) return `In ${diffDays} days · ${label}`;
  return label;
}

function formatNoteDay(dateISO: string): string {
  const d = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateISO;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function NoteEditIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
      <path
        d="M8.2 1.8l2 2L4.5 9.5 2 10l.5-2.5L8.2 1.8z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NoteRemoveIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
      <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function UpcomingExpensesPanel({
  store,
  onAction,
  focusDateISO,
  limit = 8,
}: {
  store: FetyStore;
  onAction: (action: FetyActionTarget) => void;
  focusDateISO: string;
  limit?: number;
}) {
  const ref = useMemo(() => new Date(`${focusDateISO}T12:00:00`), [focusDateISO]);
  const upcoming = useMemo(
    () => buildUpcomingExpenses(store, ref, { limit }),
    [store, store.bills, store.recurringTransactions, focusDateISO, ref, limit],
  );

  if (upcoming.length === 0) {
    return (
      <div className="fety-insights-feed-empty fety-home-upcoming-empty">
        <p>No upcoming expenses on file.</p>
        <button type="button" className="fety-insights-feed-link" onClick={() => onAction({ type: "bills" })}>
          Add bills in Budget
        </button>
      </div>
    );
  }

  return (
    <ul className="fety-insights-feed-list fety-home-upcoming-list">
      {upcoming.map((row) => (
        <li key={row.id} className="fety-insights-feed-row fety-home-upcoming-row">
          <span className="fety-insights-feed-icon" aria-hidden>
            {row.icon || "📋"}
          </span>
          <div className="fety-insights-feed-main">
            <p className="fety-insights-feed-title">{row.name}</p>
            <p className="fety-insights-feed-meta">{formatDueDay(row.dateISO, ref)}</p>
          </div>
          <span className="fety-insights-feed-amount">{formatUsd(row.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

export function NotesPanel({
  store,
  initialComposeDateISO,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}: {
  store: FetyStore;
  /** Starting date for the add-note picker (e.g. calendar selection). */
  initialComposeDateISO?: string;
  onAddNote: (dateISO: string, text: string) => void;
  onUpdateNote?: (dateISO: string, noteId: string, text: string) => void;
  onDeleteNote: (dateISO: string, noteId: string) => void;
}) {
  const [composeDateISO, setComposeDateISO] = useState(initialComposeDateISO ?? todayISO());
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<{ dateISO: string; noteId: string } | null>(null);
  const [editDraft, setEditDraft] = useState("");

  useEffect(() => {
    if (initialComposeDateISO) setComposeDateISO(initialComposeDateISO);
  }, [initialComposeDateISO]);

  const allNotes = useMemo(() => listSavedCalendarNotes(store.calendarNotes), [store.calendarNotes]);

  const add = () => {
    const trimmed = draft.trim();
    if (!trimmed || !composeDateISO) return;
    onAddNote(composeDateISO, trimmed);
    setDraft("");
  };

  const startEdit = (row: SavedCalendarNoteRow) => {
    setEditing({ dateISO: row.dateISO, noteId: row.id });
    setEditDraft(row.text);
  };

  const cancelEdit = () => {
    setEditing(null);
    setEditDraft("");
  };

  const saveEdit = () => {
    if (!editing || !onUpdateNote) return;
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    onUpdateNote(editing.dateISO, editing.noteId, trimmed);
    setEditing(null);
    setEditDraft("");
  };

  return (
    <div className="fety-home-notes">
      {allNotes.length > 0 ? (
        <ul className="fety-home-notes-all-list" aria-label="All notes">
          {allNotes.map((row) => {
            const isEditing = editing?.noteId === row.id && editing.dateISO === row.dateISO;
            return (
              <li key={`${row.dateISO}:${row.id}`} className="fety-home-notes-all-item">
                {isEditing ? (
                  <>
                    <div className="fety-home-notes-all-head">
                      <p className="fety-home-notes-all-date">{formatNoteDay(row.dateISO)}</p>
                    </div>
                    <label className="fety-day-notes-row-edit-field fety-home-notes-all-edit-field">
                      <textarea value={editDraft} onChange={(e) => setEditDraft(e.target.value)} rows={2} autoFocus />
                    </label>
                    <div className="fety-day-notes-row-actions fety-day-notes-row-actions--edit">
                      <button type="button" className="fety-day-notes-row-save" disabled={!editDraft.trim()} onClick={saveEdit}>
                        Save
                      </button>
                      <button type="button" className="fety-day-notes-row-cancel" onClick={cancelEdit}>
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="fety-home-notes-all-head">
                      <p className="fety-home-notes-all-date">{formatNoteDay(row.dateISO)}</p>
                      <div className="fety-home-notes-all-actions">
                        {onUpdateNote ? (
                          <button
                            type="button"
                            className="fety-home-notes-icon-btn"
                            aria-label="Edit note"
                            onClick={() => startEdit(row)}
                          >
                            <NoteEditIcon />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="fety-home-notes-icon-btn fety-home-notes-icon-btn--danger"
                          aria-label="Remove note"
                          onClick={() => onDeleteNote(row.dateISO, row.id)}
                        >
                          <NoteRemoveIcon />
                        </button>
                      </div>
                    </div>
                    <p className="fety-home-notes-all-text">{row.text}</p>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="fety-day-notes-empty">No notes yet.</p>
      )}

      <div className="fety-home-notes-compose">
        <label className="fety-home-notes-date-field">
          <span className="fety-label">Date</span>
          <input
            type="date"
            value={composeDateISO}
            onChange={(e) => setComposeDateISO(e.target.value)}
            aria-label="Note date"
          />
        </label>
        <label className="fety-day-notes-compose">
          <span className="fety-label">Add a note</span>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="What should you remember?"
            rows={3}
          />
        </label>
        <div className="fety-cal-note-footer">
          <button type="button" className="fety-cal-note-save" disabled={!draft.trim() || !composeDateISO} onClick={add}>
            Add note
          </button>
        </div>
      </div>
    </div>
  );
}