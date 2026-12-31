import { syncCodeShareClipboardText } from "./syncCodeInvite";
import { formatSyncCode } from "./syncRoom";

/** @deprecated Prefer share payload via {@link shareSyncCode} (link + instructions, not inline code). */
export function syncCodeShareText(formattedCode: string): string {
  return syncCodeShareClipboardText(formattedCode);
}

export async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!ok) throw new Error("Could not copy to clipboard.");
}

export async function copySyncCode(rawOrFormatted: string): Promise<string> {
  const formatted = formatSyncCode(rawOrFormatted);
  await copyTextToClipboard(formatted);
  return formatted;
}

export type ShareSyncCodeResult = "shared" | "copied" | "cancelled";

/** Native share sheet when available; otherwise copies full instructions to clipboard. */
export async function shareSyncCode(rawOrFormatted: string): Promise<ShareSyncCodeResult> {
  const formatted = formatSyncCode(rawOrFormatted);
  // One body string: iOS Messages often drops `text` when `url` is also set — keep the link in the message.
  const shareBody = syncCodeShareClipboardText(formatted);
  const clipboardFallback = shareBody;
  if (navigator.share) {
    try {
      await navigator.share({
        title: "Connect Fety on another device",
        text: shareBody,
      });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      await copyTextToClipboard(clipboardFallback);
      return "copied";
    }
  }
  await copyTextToClipboard(clipboardFallback);
  return "copied";
}