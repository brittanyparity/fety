import { useState, type FormEvent } from "react";
import {
  activateEtsyLicenseKey,
  formatLicenseKey,
  isEtsyLicenseActive,
} from "../lib/etsyLicense";
import type { EtsyLicenseRecord, UserProfile } from "../types/fety";

export default function SplashEtsyPanel({
  profile,
  licenseGateEnabled,
  onUnlock,
  onContinue,
}: {
  profile: UserProfile;
  licenseGateEnabled: boolean;
  onUnlock: (record: EtsyLicenseRecord) => void;
  onContinue: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const licensed = isEtsyLicenseActive(profile);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result = await activateEtsyLicenseKey(draft);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onUnlock(result.record);
    setDraft("");
  };

  return (
    <div className="fety-splash-etsy-panel">
      <p className="fety-splash-sync-card-eyebrow">Etsy purchase</p>
      <h1 className="fety-splash-login-title">Welcome, Etsy buyer</h1>
      <p className="fety-splash-login-lede">
        Paste the license key from your download (PDF or Etsy message). One key unlocks Fety on every device you use.
      </p>
      {licensed ? (
        <div className="fety-splash-etsy-licensed">
          <p className="fety-splash-login-note fety-splash-login-note--ok" role="status">
            License active on this device
            {profile.etsyLicense?.hint ? ` (···${profile.etsyLicense.hint})` : ""}.
          </p>
          <button type="button" className="fety-splash-btn-primary fety-splash-btn-lg" onClick={onContinue}>
            Get started
          </button>
        </div>
      ) : (
        <form className="fety-splash-login-form" onSubmit={submit}>
          <label className="fety-splash-field">
            <span className="fety-label">License key</span>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => {
                const f = formatLicenseKey(draft);
                if (f.startsWith("FETY-")) setDraft(f);
              }}
              placeholder="FETY-XXXX-XXXX-XXXX"
              autoComplete="off"
              spellCheck={false}
              className="fety-license-gate-input"
              required
            />
          </label>
          {error ? (
            <p className="fety-license-gate-error" role="alert">
              {error}
            </p>
          ) : null}
          {licenseGateEnabled ? (
            <p className="fety-settings-muted" style={{ margin: 0 }}>
              You&apos;ll need a valid key before starting your setup.
            </p>
          ) : null}
          <button type="submit" className="fety-splash-btn-primary fety-splash-btn-lg" style={{ width: "100%" }} disabled={busy}>
            {busy ? "Checking…" : "Unlock Fety"}
          </button>
        </form>
      )}
    </div>
  );
}