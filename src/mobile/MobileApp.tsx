import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  MOBILE_HOME_SECTION_IDS,
  MOBILE_HOME_SECTION_LABELS,
  MOBILE_INSIGHTS_SECTION_IDS,
  MOBILE_INSIGHTS_SECTION_LABELS,
  mobileHomeSectionOrder,
  mobileInsightsSectionOrder,
} from "../lib/mobileSectionOrder";
import { FetyLogo } from "../FetyLogo";
import UndoToast from "../components/UndoToast";
import { endingBalanceOnDate, mergeCalendarMaps, todayISO } from "../lib/fetyCalculations";
import { calendarYearsForHomeView } from "../lib/calendarView";
import type { FinanceSummary, FetyStore, Transaction } from "../types/fety";
import type { AddTransactionModalActions, AddTransactionPayload } from "../components/AddTransactionModal";
import AppUpdateBanner from "../components/AppUpdateBanner";
import { NetWorthManageView, ProfileSettingsView } from "../views/ManageViews";
import { MobileFilterIcon, MobileSettingsIcon, MobileWidgetsIcon } from "./MobileNavIcons";
import MobileSectionReorderSheet from "./MobileSectionReorderSheet";
import MobileHeaderDatePicker from "./MobileHeaderDatePicker";
import MobileTabBar from "./MobileTabBar";
import MobileHomeTab from "./MobileHomeTab";
import MobileTransactionsTab from "./MobileTransactionsTab";
import MobileBudgetTab from "./MobileBudgetTab";
import MobileInsightsTab from "./MobileInsightsTab";
import MobileGoalsTab from "./MobileGoalsTab";
import type { MobileManageActions, MobileTab } from "./types";

export type MobileAppData = {
  addTransaction: (input: AddTransactionPayload) => Transaction;
  updateTransaction: (
    id: string,
    updates: Partial<
      Pick<
        Transaction,
        | "desc"
        | "amount"
        | "type"
        | "category"
        | "dateISO"
        | "fromAccountId"
        | "toAccountId"
        | "goalId"
        | "postingStatus"
        | "completedAtISO"
      >
    >,
  ) => void;
  deleteTransaction: (id: string) => void;
  updateProfile: (u: Partial<FetyStore["profile"]>) => void;
  resetAll: () => void;
  startFreshSetup: () => void;
  addCalendarNote: (dateISO: string, text: string) => void;
  updateCalendarNote: (dateISO: string, noteId: string, text: string) => void;
  deleteCalendarNote: (dateISO: string, noteId: string) => void;
  undoOffer: { label: string } | null;
  undoLastChange: () => void;
  dismissUndo: () => void;
  replaceStoreFromCloud: (store: FetyStore) => void;
  manage: MobileManageActions;
};

type SettingsSection = "profile" | "networth";
type SectionReorderPage = "home" | "insights";

export default function MobileApp({
  store,
  summary,
  data,
  addTransactionActions,
  balanceChart,
  inviteSyncCode = null,
  onSyncInviteConsumed,
  cloudSessionEmail,
  cloudSyncing,
  cloudSyncError,
  cloudLastSyncedAt,
  onCloudSignOut,
  onLogoClick,
}: {
  store: FetyStore;
  summary: FinanceSummary;
  data: MobileAppData;
  addTransactionActions: AddTransactionModalActions;
  balanceChart?: ReactNode;
  inviteSyncCode?: string | null;
  onSyncInviteConsumed?: () => void;
  cloudSessionEmail?: string | null;
  cloudSyncing?: boolean;
  cloudSyncError?: string | null;
  cloudLastSyncedAt?: string | null;
  onCloudSignOut?: () => void;
  onLogoClick?: () => void;
}) {
  const [tab, setTab] = useState<MobileTab>("home");
  const [selectedDateISO, setSelectedDateISO] = useState(todayISO);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("profile");
  const [transactionsAccountFilter, setTransactionsAccountFilter] = useState<string | null>(null);
  const [txnFiltersOpen, setTxnFiltersOpen] = useState(false);
  const [txnFiltersActive, setTxnFiltersActive] = useState(false);
  const [sectionReorderPage, setSectionReorderPage] = useState<SectionReorderPage | null>(null);
  useEffect(() => {
    document.documentElement.dataset.fetyMobileShell = "1";
    return () => {
      delete document.documentElement.dataset.fetyMobileShell;
    };
  }, []);

  useEffect(() => {
    setSectionReorderPage(null);
  }, [tab]);

  useEffect(() => {
    if (!inviteSyncCode?.trim()) return;
    setSettingsOpen(true);
    setSettingsSection("profile");
  }, [inviteSyncCode]);

  const {
    addTransaction,
    updateTransaction,
    deleteTransaction,
    updateProfile,
    resetAll,
    startFreshSetup,
    undoOffer,
    undoLastChange,
    dismissUndo,
    manage,
  } = data;

  const homeEndingBalanceForDate = useCallback(
    (dateISO: string) => {
      const focusDate = new Date(`${dateISO}T12:00:00`);
      const years = calendarYearsForHomeView("monthly", focusDate);
      const map = mergeCalendarMaps(store, years);
      return map.get(dateISO)?.endBal ?? endingBalanceOnDate(store, dateISO);
    },
    [store],
  );

  const openTransactionsForAccount = (accountId: string) => {
    setTransactionsAccountFilter(accountId);
    setTab("transactions");
    setSettingsOpen(false);
  };

  const showSectionReorder = tab === "home" || tab === "insights";

  const sectionReorderConfig = useMemo(() => {
    if (sectionReorderPage === "home") {
      return {
        title: "Arrange Home sections",
        hint: "Press and hold a section, then drag it into place.",
        items: MOBILE_HOME_SECTION_IDS.map((id) => ({ id, label: MOBILE_HOME_SECTION_LABELS[id] })),
        order: mobileHomeSectionOrder(store.profile),
      };
    }
    if (sectionReorderPage === "insights") {
      const includeAccounts = Boolean(balanceChart);
      const allowed = MOBILE_INSIGHTS_SECTION_IDS.filter((id) => includeAccounts || id !== "accounts");
      return {
        title: "Arrange Insights sections",
        hint: "Press and hold a section, then drag it into place.",
        items: allowed.map((id) => ({ id, label: MOBILE_INSIGHTS_SECTION_LABELS[id] })),
        order: mobileInsightsSectionOrder(store.profile, { includeAccounts }),
      };
    }
    return null;
  }, [sectionReorderPage, store.profile, balanceChart]);

  return (
    <div className="fety-mobile-shell">
      <AppUpdateBanner />
      <header className="fety-mobile-header fety-mobile-header--frosted">
        <div className="fety-mobile-header-slot fety-mobile-header-slot--left">
          {onLogoClick ? (
            <button type="button" className="fety-mobile-header-logo" aria-label="Fety home" onClick={onLogoClick}>
              <FetyLogo />
            </button>
          ) : (
            <FetyLogo />
          )}
        </div>
        <div className="fety-mobile-header-center">
          {tab === "transactions" ? (
            <button
              type="button"
              className={`fety-mobile-header-tool-btn${txnFiltersActive ? " fety-mobile-header-tool-btn--active" : ""}`}
              aria-label="Filter transactions"
              aria-expanded={txnFiltersOpen}
              onClick={() => setTxnFiltersOpen(true)}
            >
              <MobileFilterIcon />
            </button>
          ) : null}
        </div>
        <div className="fety-mobile-header-slot fety-mobile-header-slot--right">
          {showSectionReorder ? (
            <button
              type="button"
              className="fety-mobile-header-tool-btn fety-mobile-header-sections-btn"
              aria-label="Arrange sections"
              onClick={() => setSectionReorderPage(tab === "insights" ? "insights" : "home")}
            >
              <MobileWidgetsIcon />
            </button>
          ) : null}
          <button
            type="button"
            className="fety-mobile-header-settings"
            aria-label="Account settings"
            onClick={() => {
              setSettingsSection("profile");
              setSettingsOpen(true);
            }}
          >
            <MobileSettingsIcon />
          </button>
        </div>
      </header>

      <main
        className={`fety-mobile-main${tab === "home" ? " fety-mobile-main--home" : ""}${tab === "transactions" ? " fety-mobile-main--transactions" : ""}`}
      >
        {tab === "home" ? (
          <MobileHomeTab
            store={store}
            selectedDateISO={selectedDateISO}
            onSelectedDateChange={setSelectedDateISO}
            onAddTransaction={addTransaction}
            addTransactionActions={addTransactionActions}
            onUpdateTransaction={updateTransaction}
            onDeleteTransaction={deleteTransaction}
            onAddCalendarNote={data.addCalendarNote}
            onUpdateCalendarNote={data.updateCalendarNote}
            onDeleteCalendarNote={data.deleteCalendarNote}
            onNavigateTab={setTab}
            endingBalanceForDate={homeEndingBalanceForDate}
          />
        ) : null}
        {tab === "transactions" ? (
          <MobileTransactionsTab
            store={store}
            onAdd={addTransaction}
            addTransactionActions={addTransactionActions}
            onUpdate={updateTransaction}
            onDelete={deleteTransaction}
            accountFilter={transactionsAccountFilter}
            filtersOpen={txnFiltersOpen}
            onFiltersOpenChange={setTxnFiltersOpen}
            onFiltersActiveChange={setTxnFiltersActive}
          />
        ) : null}
        {tab === "budget" ? <MobileBudgetTab summary={summary} store={store} actions={manage} /> : null}
        {tab === "insights" ? (
          <MobileInsightsTab store={store} balanceChart={balanceChart} onUpdateProfile={updateProfile} />
        ) : null}
        {tab === "goals" ? <MobileGoalsTab store={store} actions={manage} /> : null}
      </main>

      <MobileTabBar active={tab} onChange={setTab} />

      {sectionReorderConfig ? (
        <MobileSectionReorderSheet
          open={sectionReorderPage !== null}
          title={sectionReorderConfig.title}
          hint={sectionReorderConfig.hint}
          items={sectionReorderConfig.items}
          order={sectionReorderConfig.order}
          onOrderChange={(next) => {
            if (sectionReorderPage === "home") {
              updateProfile({ mobileHomeSectionOrder: next });
            } else if (sectionReorderPage === "insights") {
              updateProfile({ mobileInsightsSectionOrder: next });
            }
          }}
          onClose={() => setSectionReorderPage(null)}
        />
      ) : null}

      {settingsOpen ? (
        <div className="fety-mobile-settings-overlay" role="dialog" aria-label="Settings">
          <div className="fety-mobile-settings-panel">
            <header className="fety-mobile-settings-head">
              <h2>Settings</h2>
              <button type="button" className="fety-mobile-link-btn" onClick={() => setSettingsOpen(false)}>
                Done
              </button>
            </header>
            <div className="fety-mobile-settings-segments" role="tablist" aria-label="Settings sections">
              <button
                type="button"
                role="tab"
                aria-selected={settingsSection === "profile"}
                className={`fety-mobile-settings-segment${settingsSection === "profile" ? " fety-mobile-settings-segment--active" : ""}`}
                onClick={() => setSettingsSection("profile")}
              >
                Profile
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={settingsSection === "networth"}
                className={`fety-mobile-settings-segment${settingsSection === "networth" ? " fety-mobile-settings-segment--active" : ""}`}
                onClick={() => setSettingsSection("networth")}
              >
                Net worth
              </button>
            </div>
            <div className="fety-mobile-settings-body">
              {settingsSection === "profile" ? (
                <ProfileSettingsView
                  profile={store.profile}
                  store={store}
                  initialSyncCode={inviteSyncCode}
                  onSyncInviteConsumed={onSyncInviteConsumed}
                  cloudSessionEmail={cloudSessionEmail}
                  cloudSyncing={cloudSyncing}
                  cloudSyncError={cloudSyncError}
                  cloudLastSyncedAt={cloudLastSyncedAt}
                  onCloudSignOut={onCloudSignOut}
                  onUpdateProfile={updateProfile}
                  onReset={resetAll}
                  onImportStore={data.replaceStoreFromCloud}
                  onOpenPage={(page) => {
                    if (page === "dashboard") setTab("home");
                    else if (page === "spending") setTab("transactions");
                    else if (page === "budget") setTab("budget");
                    else if (page === "goals") setTab("goals");
                    else if (page === "networth") {
                      setSettingsSection("networth");
                      return;
                    }
                    setSettingsOpen(false);
                  }}
                  onRestartSetup={() => {
                    if (confirm("Clear all data and run setup again? This cannot be undone.")) {
                      startFreshSetup();
                      setSettingsOpen(false);
                    }
                  }}
                />
              ) : (
                <NetWorthManageView
                  accounts={store.accounts}
                  ledgerStore={store}
                  onUpdateAccount={manage.updateAccount}
                  onAddAccount={manage.addAccount}
                  onDeleteAccount={manage.deleteAccount}
                  onReconcileAccount={manage.reconcileAccount}
                  onOpenTransactionsForAccount={openTransactionsForAccount}
                />
              )}
            </div>
          </div>
        </div>
      ) : null}

      {undoOffer ? (
        <UndoToast message={undoOffer.label} onUndo={undoLastChange} onDismiss={dismissUndo} />
      ) : null}
    </div>
  );
}
