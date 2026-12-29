import { useCallback, useMemo, useState, type ReactNode } from "react";
import AddTransactionModal, {
  type AddTransactionModalActions,
  type AddTransactionPayload,
} from "../components/AddTransactionModal";
import { mergeCalendarMaps, computeSummary, todayISO } from "../lib/fetyCalculations";
import { pageForAction } from "../lib/financialAnalysis";
import { calendarYearsForHomeView } from "../lib/calendarView";
import { mobileHomeSectionOrder, type MobileHomeSectionId } from "../lib/mobileSectionOrder";
import type { FetyActionTarget } from "../types/analysis";
import type { FetyStore } from "../types/fety";
import { HomeCalendarDailyDetail } from "../views/calendar/homeCalendarPeriodDetail";
import { NotesPanel, UpcomingExpensesPanel } from "../views/homePanels";
import { HomeAtAGlance } from "../views/HomeView";
import MobileFabAdd from "./MobileFabAdd";
import MobileHeaderDatePicker from "./MobileHeaderDatePicker";
import type { MobileTab } from "./types";

function mobileTabForPage(page: ReturnType<typeof pageForAction>): MobileTab {
  if (page === "budget") return "budget";
  if (page === "spending") return "transactions";
  if (page === "goals") return "goals";
  return "home";
}

export default function MobileHomeTab({
  store,
  selectedDateISO,
  onSelectedDateChange,
  onAddTransaction,
  addTransactionActions,
  onUpdateTransaction,
  onDeleteTransaction,
  onAddCalendarNote,
  onUpdateCalendarNote,
  onDeleteCalendarNote,
  onNavigateTab,
  endingBalanceForDate,
}: {
  store: FetyStore;
  selectedDateISO: string;
  onSelectedDateChange: (iso: string) => void;
  onAddTransaction: (input: AddTransactionPayload) => void;
  addTransactionActions?: AddTransactionModalActions;
  onUpdateTransaction: Parameters<typeof HomeCalendarDailyDetail>[0]["onUpdateTransaction"];
  onDeleteTransaction: (id: string) => void;
  onAddCalendarNote: (dateISO: string, text: string) => void;
  onUpdateCalendarNote: (dateISO: string, noteId: string, text: string) => void;
  onDeleteCalendarNote: (dateISO: string, noteId: string) => void;
  onNavigateTab: (tab: MobileTab) => void;
  endingBalanceForDate?: (dateISO: string) => number;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const focusDate = useMemo(() => new Date(`${selectedDateISO}T12:00:00`), [selectedDateISO]);
  const calendarYears = useMemo(() => calendarYearsForHomeView("monthly", focusDate), [focusDate]);
  const calendarMap = useMemo(() => mergeCalendarMaps(store, calendarYears), [store, calendarYears]);
  const dayData = calendarMap.get(selectedDateISO);
  const date = useMemo(() => new Date(`${selectedDateISO}T12:00:00`), [selectedDateISO]);
  const summary = useMemo(() => computeSummary(store, focusDate), [store, focusDate]);
  const upcomingAnchorISO = todayISO();
  const isFutureDailyActivity = selectedDateISO > upcomingAnchorISO;

  const sectionOrder = useMemo(() => mobileHomeSectionOrder(store.profile), [store.profile]);

  const onHomeAction = useCallback(
    (action: FetyActionTarget) => {
      onNavigateTab(mobileTabForPage(pageForAction(action)));
    },
    [onNavigateTab],
  );

  const sections: Record<MobileHomeSectionId, ReactNode> = {
    day: (
      <section
        key="day"
        className="fety-home-card fety-mobile-home-card fety-mobile-home-card--day"
        aria-labelledby="fety-mobile-home-day-title"
      >
        <header className="fety-home-card-header">
          <h2 id="fety-mobile-home-day-title" className="fety-home-card-title">
            Daily activity
          </h2>
        </header>
        <div className="fety-home-card-body fety-home-card-body--daily-activity">
          <div className="fety-mobile-home-day-date-row">
            <MobileHeaderDatePicker
              selectedISO={selectedDateISO}
              onSelect={onSelectedDateChange}
              endingBalanceForDate={endingBalanceForDate}
              className="fety-mobile-date-picker-trigger--section"
            />
          </div>
          <div className="fety-mobile-home-day-content">
            <HomeCalendarDailyDetail
              date={date}
              dateISO={selectedDateISO}
              data={dayData}
              calendarNotes={store.calendarNotes}
              store={store}
              showInlineNotes={false}
              showPeriodHeader={false}
              compactBalanceLabels
              onUpdateTransaction={onUpdateTransaction}
              onDeleteTransaction={onDeleteTransaction}
              onAddCalendarNote={onAddCalendarNote}
              onUpdateCalendarNote={onUpdateCalendarNote}
              onDeleteCalendarNote={onDeleteCalendarNote}
            />
          </div>
          {isFutureDailyActivity ? (
            <p className="fety-mobile-home-day-planned-note">
              Figures on future dates are planned amounts based on your scheduled activity, not actual balances yet.
            </p>
          ) : null}
        </div>
      </section>
    ),
    notes: (
      <section
        key="notes"
        className="fety-home-card fety-mobile-home-card fety-mobile-home-card--notes"
        aria-labelledby="fety-mobile-home-notes-title"
      >
        <header className="fety-home-card-header">
          <h2 id="fety-mobile-home-notes-title" className="fety-home-card-title">
            Notes
          </h2>
        </header>
        <div className="fety-home-card-body">
          <NotesPanel
            store={store}
            initialComposeDateISO={selectedDateISO}
            onAddNote={onAddCalendarNote}
            onUpdateNote={onUpdateCalendarNote}
            onDeleteNote={onDeleteCalendarNote}
          />
        </div>
      </section>
    ),
    glance: (
      <section
        key="glance"
        className="fety-home-card fety-mobile-home-card fety-mobile-home-card--glance"
        aria-labelledby="fety-mobile-home-glance-title"
      >
        <header className="fety-home-card-header">
          <h2 id="fety-mobile-home-glance-title" className="fety-home-card-title">
            At a glance
          </h2>
        </header>
        <div className="fety-home-card-body">
          <HomeAtAGlance
            store={store}
            summary={summary}
            rangeStartISO={selectedDateISO}
            rangeEndISO={selectedDateISO}
          />
        </div>
      </section>
    ),
    upcoming: (
      <section
        key="upcoming"
        className="fety-home-card fety-mobile-home-card fety-mobile-home-card--upcoming"
        aria-labelledby="fety-mobile-home-upcoming-title"
      >
        <header className="fety-home-card-header">
          <h2 id="fety-mobile-home-upcoming-title" className="fety-home-card-title">
            Upcoming expenses
          </h2>
        </header>
        <div className="fety-home-card-body">
          <div className="fety-home-mid-subpanel fety-home-mid-subpanel--light fety-home-mid-subpanel--upcoming">
            <div className="fety-home-mid-subpanel-body">
              <UpcomingExpensesPanel store={store} onAction={onHomeAction} focusDateISO={upcomingAnchorISO} />
            </div>
          </div>
        </div>
      </section>
    ),
  };

  return (
    <div className="fety-mobile-home fety-mobile-home--split">
      <div className="fety-mobile-home-scroll">{sectionOrder.map((id) => sections[id])}</div>
      <MobileFabAdd onClick={() => setAddOpen(true)} />
      <AddTransactionModal
        open={addOpen}
        dateISO={selectedDateISO || todayISO()}
        store={store}
        onClose={() => setAddOpen(false)}
        onSubmit={onAddTransaction}
        actions={addTransactionActions}
      />
    </div>
  );
}