import { useCallback, useEffect, useState, type ClipboardEvent, type FormEvent } from "react";
import type { FetyStore } from "../types/fety";
import { syncSetupHelpMessage } from "../lib/cloud/supabaseEnv";
import { formatSyncCode, joinDeviceSyncRoom, parseSyncCodeFromText } from "../lib/deviceSync/syncRoom";

export type SyncCodeConnectResult =
  | { ok: true; store: FetyStore; message: string }
  | { ok: true; linkedOnly: true; message: string }
  | { ok: false; error: string };

export async function connectWithSyncCode(rawCode: string): Promise<SyncCodeConnectResult> {
  const parsed = parseSyncCodeFromText(rawCode);
  if (!parsed) {
    return { ok: false, error: "Enter your sync code (for example ABCD-1234)." };
  }
  const remote = await joinDeviceSyncRoom(parsed);
  if (remote) {
    return {
      ok: true,
      store: remote.store,
      message: "Connected and downloaded your planner.",
    };
  }
  return {
    ok: true,
    linkedOnly: true,
    message: "Code linked on this device. Upload from your other device, then download here.",
  };
}

type SyncCodeConnectProps = {
  configured: boolean;
  disabled?: boolean;
  inputId?: string;
  submitLabel?: string;
  label?: string;
  hideLabel?: boolean;
  onSuccess: (result: SyncCodeConnectResult) => void;
  /** Pre-fill from a share link or invite (`?fety_sync=`). */
  initialCode?: string | null;
  className?: string;
};

export default function SyncCodeConnect({
  configured,
  disabled = false,
  inputId = "fety-sync-join",
  submitLabel = "Connect",
  label = "Connect with a sync code",
  hideLabel = false,
  onSuccess,
  initialCode = null,
  className = "",
}: SyncCodeConnectProps) {
  const [joinDraft, setJoinDraft] = useState(() =>
    initialCode?.trim() ? formatSyncCode(initialCode) : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialCode?.trim()) return;
    setJoinDraft(formatSyncCode(initialCode));
  }, [initialCode]);

  const submit = useCallback(async () => {
    if (!configured) {
      setError(syncSetupHelpMessage() || "Device sync is not configured for this build yet.");
      return;
    }
    if (disabled || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await connectWithSyncCode(joinDraft);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setJoinDraft("");
      onSuccess(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not connect with that code.");
    } finally {
      setBusy(false);
    }
  }, [configured, disabled, busy, joinDraft, onSuccess]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submit();
  };

  const parsedDraft = joinDraft.trim() ? parseSyncCodeFromText(joinDraft) : null;

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    if (!text.trim()) return;
    const parsed = parseSyncCodeFromText(text);
    if (parsed && text.trim().length > parsed.length + 8) {
      e.preventDefault();
      setJoinDraft(parsed);
    }
  };

  return (
    <form className={`fety-sync-connect ${className}`.trim()} onSubmit={onSubmit}>
      {hideLabel ? null : (
        <label className="fety-label" htmlFor={inputId}>
          {label}
        </label>
      )}
      <div className="fety-settings-join-row fety-sync-connect-row">
        <input
          id={inputId}
          className="fety-settings-input"
          value={joinDraft}
          onChange={(e) => setJoinDraft(e.target.value)}
          onPaste={onPaste}
          placeholder="ABCD-1234"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          disabled={busy || disabled}
        />
        <button
          type="submit"
          className="fety-settings-btn fety-settings-btn--primary fety-sync-connect-submit"
          disabled={disabled || busy || !joinDraft.trim()}
          aria-busy={busy}
        >
          {busy ? "Connecting…" : submitLabel}
        </button>
      </div>
      {parsedDraft && parsedDraft !== joinDraft.trim() && parsedDraft !== formattedPreview ? (
        <p className="fety-settings-muted" style={{ margin: "6px 0 0" }}>
          Using code: <strong>{parsedDraft}</strong>
        </p>
      ) : null}
      {error ? <p className="fety-settings-err">{error}</p> : null}
    </form>
  );
}