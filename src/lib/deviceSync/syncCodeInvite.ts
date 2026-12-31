import { formatSyncCode, normalizeSyncCode, parseSyncCodeFromText } from "./syncRoom";

export const SYNC_CODE_URL_PARAM = "fety_sync";

function defaultInviteOrigin(): string {
  return typeof window !== "undefined" ? window.location.origin : "https://fety.app";
}

export function syncCodeInviteUrl(formattedOrRaw: string, origin = defaultInviteOrigin()): string {
  const normalized = normalizeSyncCode(formattedOrRaw);
  const url = new URL("/", origin);
  url.searchParams.set(SYNC_CODE_URL_PARAM, normalized);
  return url.toString();
}

export function syncCodeShareInstructions(formattedOrRaw: string): string {
  const formatted = formatSyncCode(formattedOrRaw);
  return [
    `FETY SYNC CODE: ${formatted}`,
    "",
    "You're one step closer to managing your finances with Fety on another device!",
    "",
    "Follow the link below and click \"Download my planner\" to open your Fety dashboard.",
  ].join("\n");
}

/** Read sync code from `?fety_sync=` and remove it from the address bar (keeps code out of history bookmarks). */
export function consumeSyncCodeFromUrl(location: Location = window.location): string | null {
  const params = new URLSearchParams(location.search);
  const raw = params.get(SYNC_CODE_URL_PARAM) ?? params.get("sync");
  if (!raw?.trim()) return null;

  const parsed =
    parseSyncCodeFromText(raw) ??
    (normalizeSyncCode(raw).length >= 8 ? formatSyncCode(raw) : null);
  if (!parsed) return null;

  const url = new URL(location.href);
  url.searchParams.delete(SYNC_CODE_URL_PARAM);
  url.searchParams.delete("sync");
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, "", next || "/");
  return parsed;
}

export function syncCodeShareClipboardText(formattedCode: string, origin = defaultInviteOrigin()): string {
  const formatted = formatSyncCode(formattedCode);
  return `${syncCodeShareInstructions(formatted)}\n\n${syncCodeInviteUrl(formatted, origin)}`;
}