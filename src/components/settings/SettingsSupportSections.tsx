import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { FetyStore } from "../../types/fety";
import {
  exportFullBackupJson,
  exportTransactionsCsv,
  readBackupJsonFile,
} from "../../lib/dataExport";
import {
  buildGettingStartedChecklist,
  gettingStartedProgress,
  type GettingStartedItem,
} from "../../lib/gettingStartedChecklist";
import SyncCodeConnect, { type SyncCodeConnectResult } from "../SyncCodeConnect";
import SyncCodeShareButtons from "../SyncCodeShareButtons";
import { syncSetupHelpMessage } from "../../lib/cloud/supabaseEnv";
import {
  clearDeviceSyncCode,
  createDeviceSyncRoom,
  formatSyncCode,
  getDeviceSyncCode,
  isDeviceSyncConfiguredClient,
  readDeviceSyncMeta,
  syncPullNow,
  syncPushNow,
} from "../../lib/deviceSync/syncRoom";
import { getOrCreatePlannerId } from "../../lib/plannerIdentity";
import { importStoreSnapshot } from "../../lib/fetyStorage";
import {
  activateEtsyLicenseKey,
  formatLicenseKey,
  isEtsyLicenseActive,
  isLicenseGateEnabled,
} from "../../lib/etsyLicense";
import type { UserProfile } from "../../types/fety";

const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: "Where does my data live?",
    a: "Fety saves on this device first (browser storage). Export a backup CSV or JSON anytime under Your data. Optional device sync copies an encrypted-style snapshot to your sync room when you push.",
  },
  {
    q: "What is the Dashboard?",
    a: "Your home screen: calendar, notes, at-a-glance budget progress, upcoming bills, and Insights charts for income, spending, and affordability.",
  },
  {
    q: "Budget — flexible vs fixed items",
    a: "Flexible items are monthly spending caps by category. Fixed items are bills, paychecks, and recurring transfers that happen on a schedule.",
  },
  {
    q: "Transactions",
    a: "Every manual dollar in and out. Scheduled items from fixed budget items also appear here. Use filters and Edit for full detail.",
  },
  {
    q: "Goals & net worth",
    a: "Goals track savings targets. Net worth lists accounts, balances, and recent activity per account.",
  },
  {
    q: "Device sync vs signing in",
    a: "Sync codes work without an account. Signing in with Google or email saves your planner to your account and syncs automatically across devices.",
  },
  {
    q: "Etsy purchase",
    a: "Your listing can include a license key or private app link. Enter the key in Settings when prompted; your planner id on this device stays the same when you later create an account.",
  },
];

function SettingsCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="fety-settings-card">
      <h2 className="fety-settings-card-title">{title}</h2>
      <div className="fety-settings-card-body">{children}</div>
    </section>
  );
}

export function EtsyLicensePanel({
  profile,
  onUpdateProfile,
}: {
  profile: UserProfile;
  onUpdateProfile: (u: Partial<UserProfile>) => void;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const active = isEtsyLicenseActive(profile);
  const gate = isLicenseGateEnabled();

  return (
    <SettingsCard title="Etsy license">
      {gate ? (
        <p className="fety-settings-muted">
          {active
            ? `Licensed on this device${profile.etsyLicense?.validatedAtISO ? ` since ${new Date(profile.etsyLicense.validatedAtISO).toLocaleDateString()}` : ""}.`
            : "Enter the key from your Etsy purchase to use Fety on this device."}
        </p>
      ) : (
        <p className="fety-settings-muted">
          License gate is off in this build (development). Production Etsy builds enable it with{" "}
          <code>VITE_FETY_LICENSE_GATE</code> and <code>VITE_ETSY_LICENSE_SECRET</code>.
        </p>
      )}
      {active && profile.etsyLicense?.hint ? (
        <p className="fety-settings-muted">
          Key hint: ····{profile.etsyLicense.hint}
        </p>
      ) : null}
      <div className="fety-settings-join-row">
        <input
          className="fety-settings-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            const f = formatLicenseKey(draft);
            if (f.startsWith("FETY-")) setDraft(f);
          }}
          placeholder="FETY-XXXX-XXXX-XXXX"
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="button"
          className="fety-settings-btn fety-settings-btn--primary"
          disabled={busy || !draft.trim()}
          onClick={async () => {
            setBusy(true);
            setError(null);
            setMessage(null);
            const result = await activateEtsyLicenseKey(draft);
            setBusy(false);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            onUpdateProfile({ etsyLicense: result.record });
            setDraft("");
            setMessage("License updated on this device.");
          }}
        >
          {active ? "Update key" : "Activate"}
        </button>
      </div>
      {message ? <p className="fety-settings-ok">{message}</p> : null}
      {error ? <p className="fety-settings-err">{error}</p> : null}
      {active && import.meta.env.DEV ? (
        <button
          type="button"
          className="fety-settings-link fety-settings-link--danger"
          onClick={() => {
            if (window.confirm("Clear license on this device? (Dev only)")) {
              onUpdateProfile({ etsyLicense: undefined });
              setMessage("License cleared.");
            }
          }}
        >
          Clear license (dev)
        </button>
      ) : null}
    </SettingsCard>
  );
}

export function GettingStartedChecklist({
  store,
  onOpenPage,
}: {
  store: FetyStore;
  onOpenPage?: (page: GettingStartedItem["page"]) => void;
}) {
  const items = useMemo(() => buildGettingStartedChecklist(store), [store]);
  const progress = useMemo(() => gettingStartedProgress(items), [items]);

  return (
    <SettingsCard title="Getting started">
      <p className="fety-settings-muted">
        {progress.done} of {progress.total} core steps complete ({progress.pct}%)
      </p>
      <ul className="fety-settings-checklist">
        {items.map((item) => (
          <li key={item.id} className={`fety-settings-checklist-item${item.done ? " fety-settings-checklist-item--done" : ""}`}>
            <span className="fety-settings-check" aria-hidden>
              {item.done ? "✓" : "○"}
            </span>
            <div className="fety-settings-checklist-text">
              <p className="fety-settings-checklist-label">{item.label}</p>
              <p className="fety-settings-muted">{item.detail}</p>
              {!item.done && item.page && onOpenPage ? (
                <button type="button" className="fety-settings-link" onClick={() => onOpenPage(item.page)}>
                  Go there
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
}

export function DeviceSyncPanel({
  store,
  onRemoteStore,
  initialSyncCode = null,
  onSyncInviteConsumed,
}: {
  store: FetyStore;
  onRemoteStore: (store: FetyStore) => void;
  initialSyncCode?: string | null;
  onSyncInviteConsumed?: () => void;
}) {
  const configured = isDeviceSyncConfiguredClient();
  const linkedCode = getDeviceSyncCode();
  const displayCode = linkedCode ? formatSyncCode(linkedCode) : null;
  const meta = readDeviceSyncMeta();
  const [busy, setBusy] = useState(false);
  const [, setLinkTick] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newCodeReveal, setNewCodeReveal] = useState<string | null>(null);

  useEffect(() => {
    if (!initialSyncCode?.trim()) return;
    const t = window.setTimeout(() => {
      document.getElementById("fety-sync-join")?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById("fety-sync-join")?.focus({ preventScroll: true });
    }, 150);
    return () => window.clearTimeout(t);
  }, [initialSyncCode]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsCard title="Use on another device">
      <p className="fety-settings-muted">
        Like a private sync code: create a code on this device, enter it on another, then push or pull when you need
        the latest numbers. Inspired by passcode sync on planners such as{" "}
        <a href="https://adhdbudget.thelittlemachines.app/#screen-settings" target="_blank" rel="noreferrer">
          Budget and Planner
        </a>
        .
      </p>
      {!configured && syncSetupHelpMessage() ? (
        <p className="fety-settings-warn">{syncSetupHelpMessage()}</p>
      ) : null}
      {displayCode || newCodeReveal ? (
        <div className="fety-settings-sync-code-card">
          <p className="fety-label-strong">Your sync code</p>
          <p className="fety-settings-muted">
            {newCodeReveal && !displayCode
              ? "Save this code, then share it to your other device."
              : "Tap the code to copy only the characters. Share sends a link plus short steps (not the code buried in text)."}
          </p>
          <SyncCodeShareButtons code={displayCode ?? newCodeReveal!} disabled={busy} />
        </div>
      ) : null}
      {displayCode ? (
        <div className="fety-settings-sync-highlight">
          <p className="fety-settings-muted">
            After you change your planner on another device, tap <strong>Sync updates</strong> here to pull the latest
            copy.
          </p>
          <button
            type="button"
            className="fety-settings-btn fety-settings-btn--primary fety-settings-sync-updates-btn"
            disabled={!configured || busy}
            onClick={() =>
              run(async () => {
                const remote = await syncPullNow();
                if (!remote) {
                  setMessage("No newer data in your sync room yet. Upload from the other device first.");
                  return;
                }
                onRemoteStore(remote.store);
                setMessage("Sync updates applied — this device matches your sync room.");
              })
            }
          >
            Sync updates
          </button>
        </div>
      ) : null}
      <div className="fety-settings-btn-row">
        <button
          type="button"
          className="fety-settings-btn"
          disabled={!configured || busy}
          onClick={() =>
            run(async () => {
              const code = await createDeviceSyncRoom(store);
              setNewCodeReveal(code);
              setLinkTick((n) => n + 1);
              setMessage("Sync room created and this device uploaded.");
            })
          }
        >
          Create sync code
        </button>
        <button
          type="button"
          className="fety-settings-btn"
          disabled={!configured || busy || !displayCode}
          onClick={() =>
            run(async () => {
              await syncPushNow(store);
              setMessage("Uploaded this device’s planner to the sync room.");
            })
          }
        >
          Upload changes from this device
        </button>
      </div>
      <SyncCodeConnect
        className="fety-settings-join"
        configured={configured}
        disabled={busy}
        inputId="fety-sync-join"
        initialCode={initialSyncCode}
        onSuccess={(result: SyncCodeConnectResult) => {
          if (!result.ok) return;
          onSyncInviteConsumed?.();
          if ("store" in result) {
            onRemoteStore(result.store);
          }
          setLinkTick((n) => n + 1);
          setMessage(result.message);
        }}
      />
      {meta.lastPushedAt || meta.lastPulledAt ? (
        <p className="fety-settings-muted fety-settings-meta-lines">
          {meta.lastPushedAt ? <>Last upload {new Date(meta.lastPushedAt).toLocaleString()}</> : null}
          {meta.lastPushedAt && meta.lastPulledAt ? " · " : null}
          {meta.lastPulledAt ? <>Last download {new Date(meta.lastPulledAt).toLocaleString()}</> : null}
        </p>
      ) : null}
      {message ? <p className="fety-settings-ok">{message}</p> : null}
      {error ? <p className="fety-settings-err">{error}</p> : null}
      {displayCode ? (
        <button
          type="button"
          className="fety-settings-link fety-settings-link--danger"
          onClick={() => {
            if (window.confirm("Forget this sync code on this device? This does not delete the cloud copy.")) {
              clearDeviceSyncCode();
              setNewCodeReveal(null);
              setMessage("Sync code cleared on this device.");
            }
          }}
        >
          Forget sync code on this device
        </button>
      ) : null}
    </SettingsCard>
  );
}

export function YourDataPanel({
  store,
  onImportStore,
}: {
  store: FetyStore;
  onImportStore: (store: FetyStore) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const plannerId = getOrCreatePlannerId();
  const [error, setError] = useState<string | null>(null);

  return (
    <SettingsCard title="Your data">
      <p className="fety-settings-muted">
        Your anonymous planner id on this device: <code className="fety-settings-code">{plannerId}</code>
      </p>
      <p className="fety-settings-muted">
        Export for spreadsheets or a full backup file. Restoring JSON replaces this device’s planner. Keep a JSON backup
        before big changes; use sync codes or your cloud account to move data between devices.
      </p>
      <div className="fety-settings-btn-row">
        <button type="button" className="fety-settings-btn" onClick={() => exportTransactionsCsv(store)}>
          Download transactions (CSV)
        </button>
        <button type="button" className="fety-settings-btn" onClick={() => exportFullBackupJson(store)}>
          Download full backup (JSON)
        </button>
        <button type="button" className="fety-settings-btn" onClick={() => fileRef.current?.click()}>
          Restore backup (JSON)
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="fety-settings-file-input"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setError(null);
            try {
              const raw = await readBackupJsonFile(file);
              const migrated = importStoreSnapshot(raw);
              if (!window.confirm("Replace this device’s data with the backup? This cannot be undone except with Undo.")) {
                return;
              }
              onImportStore(migrated);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not restore backup.");
            }
          }}
        />
      </div>
      {error ? <p className="fety-settings-err">{error}</p> : null}
    </SettingsCard>
  );
}

export function SettingsFaq() {
  return (
    <SettingsCard title="Help & FAQ">
      <div className="fety-settings-faq">
        {FAQ_ITEMS.map((item) => (
          <details key={item.q} className="fety-settings-faq-item">
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </SettingsCard>
  );
}