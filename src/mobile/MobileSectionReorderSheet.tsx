import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { moveItemInOrder } from "../lib/mobileSectionOrder";

export type MobileSectionReorderItem = { id: string; label: string };

const LONG_PRESS_MS = 420;
const CANCEL_PRESS_MOVE_PX = 22;

function DragHandleIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M9 8.25h1.5M9 12h1.5M9 15.75h1.5M13.5 8.25H15M13.5 12H15M13.5 15.75H15"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

type PendingPress = {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  grabOffsetY: number;
  timerId: number;
  rect: DOMRect;
};

export default function MobileSectionReorderSheet({
  open,
  title,
  hint,
  items,
  order,
  onOrderChange,
  onClose,
}: {
  open: boolean;
  title: string;
  hint?: string;
  items: MobileSectionReorderItem[];
  order: string[];
  onOrderChange: (next: string[]) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<string[]>(order);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [pressingId, setPressingId] = useState<string | null>(null);
  const [floatStyle, setFloatStyle] = useState<CSSProperties | null>(null);
  const [placeholderHeight, setPlaceholderHeight] = useState<number | null>(null);

  const listRef = useRef<HTMLUListElement>(null);
  const rowRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const pendingPressRef = useRef<PendingPress | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const grabOffsetYRef = useRef(0);

  useEffect(() => {
    if (open) setDraft(order);
  }, [open, order]);

  useEffect(() => {
    draggingIdRef.current = draggingId;
  }, [draggingId]);

  const labelById = useCallback(
    (id: string) => items.find((item) => item.id === id)?.label ?? id,
    [items],
  );

  const clearPendingPress = useCallback(() => {
    const pending = pendingPressRef.current;
    if (pending) {
      window.clearTimeout(pending.timerId);
      pendingPressRef.current = null;
    }
  }, []);

  const releaseListCapture = useCallback((pointerId: number) => {
    const list = listRef.current;
    if (list?.hasPointerCapture(pointerId)) {
      list.releasePointerCapture(pointerId);
    }
    list?.removeAttribute("data-active-pointer-id");
  }, []);

  const endDrag = useCallback(() => {
    clearPendingPress();
    setDraggingId(null);
    setPressingId(null);
    setFloatStyle(null);
    setPlaceholderHeight(null);
  }, [clearPendingPress]);

  const startDrag = useCallback((pending: PendingPress) => {
    const { id, pointerId, rect, startY, grabOffsetY } = pending;
    pendingPressRef.current = null;
    setPressingId(null);
    setDraggingId(id);
    setPlaceholderHeight(rect.height);
    grabOffsetYRef.current = grabOffsetY;
    setFloatStyle({
      position: "fixed",
      top: startY - grabOffsetY,
      left: rect.left,
      width: rect.width,
      zIndex: 1300,
    });
    listRef.current?.setAttribute("data-active-pointer-id", String(pointerId));
  }, []);

  const targetIndexForPointer = useCallback((clientY: number, currentOrder: string[], activeId: string) => {
    let targetIndex = currentOrder.length;
    for (let i = 0; i < currentOrder.length; i++) {
      const row = rowRefs.current.get(currentOrder[i]);
      if (!row) continue;
      const rect = row.getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        targetIndex = i;
        break;
      }
    }
    const from = currentOrder.indexOf(activeId);
    if (from < 0) return from;
    if (targetIndex === from || targetIndex === from + 1) return from;
    return targetIndex > from ? targetIndex - 1 : targetIndex;
  }, []);

  const onListPointerMove = useCallback(
    (e: PointerEvent<HTMLUListElement>) => {
      const pending = pendingPressRef.current;
      if (pending && pending.pointerId === e.pointerId) {
        const dx = e.clientX - pending.startX;
        const dy = e.clientY - pending.startY;
        if (Math.hypot(dx, dy) > CANCEL_PRESS_MOVE_PX) {
          clearPendingPress();
          setPressingId(null);
        }
        return;
      }

      const activeId = draggingIdRef.current;
      if (!activeId || !listRef.current?.hasPointerCapture(e.pointerId)) return;

      setFloatStyle((prev) =>
        prev
          ? {
              ...prev,
              top: e.clientY - grabOffsetYRef.current,
            }
          : prev,
      );

      setDraft((prev) => {
        const from = prev.indexOf(activeId);
        if (from < 0) return prev;
        const to = targetIndexForPointer(e.clientY, prev, activeId);
        if (to === from) return prev;
        return moveItemInOrder(prev, from, to);
      });
    },
    [clearPendingPress, targetIndexForPointer],
  );

  const onListPointerUp = useCallback(
    (e: PointerEvent<HTMLUListElement>) => {
      clearPendingPress();
      setPressingId(null);
      releaseListCapture(e.pointerId);
      if (draggingIdRef.current) {
        endDrag();
      }
    },
    [clearPendingPress, endDrag, releaseListCapture],
  );

  const onRowPointerDown = useCallback(
    (e: PointerEvent<HTMLLIElement>, id: string) => {
      if (draggingIdRef.current) return;
      if (e.button !== 0) return;

      const row = rowRefs.current.get(id);
      if (!row) return;

      e.preventDefault();
      clearPendingPress();

      const rect = row.getBoundingClientRect();
      const grabOffsetY = e.clientY - rect.top;
      setPressingId(id);

      const timerId = window.setTimeout(() => {
        const press = pendingPressRef.current;
        if (!press || press.id !== id) return;
        startDrag(press);
      }, LONG_PRESS_MS);

      pendingPressRef.current = {
        id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        grabOffsetY,
        timerId,
        rect,
      };

      listRef.current?.setPointerCapture(e.pointerId);
    },
    [clearPendingPress, startDrag],
  );

  useEffect(() => {
    if (!open) endDrag();
  }, [open, endDrag]);

  const handleDone = () => {
    onOrderChange(draft);
    onClose();
  };

  if (!open) return null;

  const defaultHint = "Press and hold a section, then drag it into place.";

  return (
    <div
      className="fety-mobile-settings-overlay fety-mobile-section-reorder-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget && !draggingId) onClose();
      }}
    >
      <div className="fety-mobile-settings-panel fety-mobile-section-reorder-panel">
        <header className="fety-mobile-settings-head">
          <h2>{title}</h2>
          <button type="button" className="fety-mobile-link-btn" onClick={handleDone}>
            Done
          </button>
        </header>
        <p className="fety-mobile-section-reorder-hint">{hint ?? defaultHint}</p>
        <ul
          ref={listRef}
          className={`fety-mobile-section-reorder-list${draggingId ? " fety-mobile-section-reorder-list--dragging" : ""}`}
          onPointerMove={onListPointerMove}
          onPointerUp={onListPointerUp}
          onPointerCancel={onListPointerUp}
        >
          {draft.map((id) => {
            const isDragging = id === draggingId;
            const isPressing = id === pressingId && !draggingId;
            return (
              <li
                key={id}
                ref={(el) => {
                  if (el) rowRefs.current.set(id, el);
                  else rowRefs.current.delete(id);
                }}
                className={`fety-mobile-section-reorder-row${isDragging ? " fety-mobile-section-reorder-row--placeholder" : ""}${
                  isPressing ? " fety-mobile-section-reorder-row--pressing" : ""
                }`}
                data-reorder-row
                data-reorder-id={id}
                onPointerDown={(e) => onRowPointerDown(e, id)}
                onContextMenu={(e) => e.preventDefault()}
              >
                {!isDragging ? (
                  <>
                    <span className="fety-mobile-section-reorder-label">{labelById(id)}</span>
                    <span className="fety-mobile-section-reorder-handle" aria-hidden>
                      <DragHandleIcon />
                    </span>
                  </>
                ) : (
                  <span
                    className="fety-mobile-section-reorder-placeholder"
                    style={placeholderHeight ? { minHeight: placeholderHeight } : undefined}
                    aria-hidden
                  />
                )}
              </li>
            );
          })}
        </ul>
        {draggingId && floatStyle ? (
          <div className="fety-mobile-section-reorder-float" style={floatStyle} aria-hidden>
            <span className="fety-mobile-section-reorder-label">{labelById(draggingId)}</span>
            <span className="fety-mobile-section-reorder-handle">
              <DragHandleIcon />
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}