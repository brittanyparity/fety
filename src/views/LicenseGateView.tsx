import { useState, type FormEvent } from "react";
import { FetyLogo } from "../FetyLogo";
import { activateEtsyLicenseKey, formatLicenseKey } from "../lib/etsyLicense";
import type { EtsyLicenseRecord } from "../types/fety";

export default function LicenseGateView({
  onUnlock,
}: {
  onUnlock: (record: EtsyLicenseRecord) => void;
}) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
  };

  return (
    <div className="fety-license-gate">
      <div className="fety-license-gate-card">
        <div className="fety-license-gate-brand">
          <FetyLogo />
        </div>
        <h1 className="fety-license-gate-title">Enter your Etsy license</h1>
        <p className="fety-license-gate-lede">
          Paste the license key from your Etsy purchase (PDF or delivery message). One key unlocks Fety on every device
          you use — you can sync data between them from Settings later.
        </p>
        <form className="fety-license-gate-form" onSubmit={submit}>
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
          <button type="submit" className="fety-splash-btn-primary fety-splash-btn-lg" style={{ width: "100%" }} disabled={busy}>
            {busy ? "Checking…" : "Unlock Fety"}
          </button>
        </form>
        <p className="fety-license-gate-foot">
          Keys are checked on this device only; your budget data stays local until you choose device sync or sign in.
        </p>
      </div>
    </div>
  );
}