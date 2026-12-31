import { useCallback, useState } from "react";
import { copySyncCode, shareSyncCode, type ShareSyncCodeResult } from "../lib/deviceSync/syncCodeShare";
import { formatSyncCode } from "../lib/deviceSync/syncRoom";

export default function SyncCodeShareButtons({
  code,
  disabled = false,
}: {
  /** Raw or formatted sync code */
  code: string;
  disabled?: boolean;
}) {
  const formatted = formatSyncCode(code);
  const [flash, setFlash] = useState<string | null>(null);

  const ping = useCallback((msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 2500);
  }, []);

  const onCopy = async () => {
    try {
      await copySyncCode(formatted);
      ping("Copied to clipboard");
    } catch (e) {
      ping(e instanceof Error ? e.message : "Could not copy");
    }
  };

  const onShare = async () => {
    try {
      const result: ShareSyncCodeResult = await shareSyncCode(formatted);
      if (result === "shared") ping("Shared");
      else if (result === "copied") ping("Copied invite link and steps");
      else ping("Share cancelled");
    } catch (e) {
      ping(e instanceof Error ? e.message : "Could not share");
    }
  };

  return (
    <div className="fety-sync-code-share">
      <button
        type="button"
        className="fety-settings-sync-code-copy"
        disabled={disabled}
        onClick={() => void onCopy()}
        aria-label={`Sync code ${formatted}. Tap to copy.`}
      >
        <span className="fety-settings-sync-code-copy-value">{formatted}</span>
        <span className="fety-settings-sync-code-copy-hint">Tap to copy</span>
      </button>
      <button
        type="button"
        className="fety-settings-btn fety-settings-btn--primary fety-sync-code-share-btn"
        disabled={disabled}
        onClick={() => void onShare()}
      >
        Share code
      </button>
      {flash ? (
        <p className="fety-settings-ok fety-sync-code-share-flash" role="status">
          {flash}
        </p>
      ) : null}
    </div>
  );
}