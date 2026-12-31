import type { FetyStore } from "../../types/fety";
import { importStoreSnapshot, storePayloadForPersist } from "../fetyStorage";
import { getDeviceSyncSupabase, isDeviceSyncConfigured } from "../cloud/deviceSyncConfig";

const SYNC_CODE_KEY = "fety-device-sync-code-v1";
const SYNC_META_KEY = "fety-device-sync-meta-v1";

export type DeviceSyncMeta = {
  lastPulledAt?: string;
  lastPushedAt?: string;
  lastRemoteUpdatedAt?: string;
};

export function isDeviceSyncConfiguredClient(): boolean {
  return isDeviceSyncConfigured();
}

export function normalizeSyncCode(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export function formatSyncCode(raw: string): string {
  const n = normalizeSyncCode(raw);
  if (n.length <= 4) return n;
  return `${n.slice(0, 4)}-${n.slice(4, 8)}`;
}

const SYNC_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const SYNC_CODE_PAIR_RE = new RegExp(
  `\\b([${SYNC_CODE_CHARS}]{4})[-\\s]?([${SYNC_CODE_CHARS}]{4})\\b`,
  "i",
);
const SYNC_CODE_WORD_RE = new RegExp(`\\b([${SYNC_CODE_CHARS}]{8})\\b`, "i");

/** Pull an 8-character sync code out of a pasted message, label line, or plain code. */
export function parseSyncCodeFromText(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;

  const labeled = text.match(/sync\s*code\s*:?\s*([A-Za-z0-9-\s]+)/i);
  if (labeled) {
    const fromLabel = normalizeSyncCode(labeled[1]);
    if (fromLabel.length >= 8) return formatSyncCode(fromLabel.slice(0, 8));
  }

  const pair = text.match(SYNC_CODE_PAIR_RE);
  if (pair) return formatSyncCode(pair[1] + pair[2]);

  const word = text.match(SYNC_CODE_WORD_RE);
  if (word) return formatSyncCode(word[1]);

  const compact = normalizeSyncCode(text);
  if (compact.length === 8) return formatSyncCode(compact);

  return null;
}

function randomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 8; i++) {
    s += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return formatSyncCode(s);
}

async function roomIdForCode(code: string): Promise<string> {
  const normalized = normalizeSyncCode(code);
  const data = new TextEncoder().encode(`fety-sync-v1:${normalized}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function getDeviceSyncCode(): string | null {
  try {
    const v = localStorage.getItem(SYNC_CODE_KEY);
    return v?.trim() || null;
  } catch {
    return null;
  }
}

function setDeviceSyncCode(code: string) {
  localStorage.setItem(SYNC_CODE_KEY, normalizeSyncCode(code));
}

export function clearDeviceSyncCode() {
  localStorage.removeItem(SYNC_CODE_KEY);
  localStorage.removeItem(SYNC_META_KEY);
}

export function readDeviceSyncMeta(): DeviceSyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    return raw ? (JSON.parse(raw) as DeviceSyncMeta) : {};
  } catch {
    return {};
  }
}

function writeDeviceSyncMeta(meta: DeviceSyncMeta) {
  localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
}

export type RemoteSyncRow = {
  store: FetyStore;
  updatedAt: string;
};

export async function pullSyncRoom(code: string): Promise<RemoteSyncRow | null> {
  const supabase = getDeviceSyncSupabase();
  if (!supabase) throw new Error("Device sync is not configured on this build yet.");
  const roomId = await roomIdForCode(code);
  const { data, error } = await supabase
    .from("fety_sync_rooms")
    .select("store, updated_at")
    .eq("room_id", roomId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.store) return null;
  const store = importStoreSnapshot(data.store as FetyStore);
  return { store, updatedAt: data.updated_at as string };
}

export async function pushSyncRoom(code: string, store: FetyStore): Promise<string> {
  const supabase = getDeviceSyncSupabase();
  if (!supabase) throw new Error("Device sync is not configured on this build yet.");
  const roomId = await roomIdForCode(code);
  const payload = storePayloadForPersist(store);
  const { data, error } = await supabase
    .from("fety_sync_rooms")
    .upsert({ room_id: roomId, store: payload, updated_at: new Date().toISOString() }, { onConflict: "room_id" })
    .select("updated_at")
    .single();
  if (error) throw new Error(error.message);
  return (data.updated_at as string) ?? new Date().toISOString();
}

/** Create a new sync code, upload current store, and save code on this device. */
export async function createDeviceSyncRoom(store: FetyStore): Promise<string> {
  const code = randomCode();
  const updatedAt = await pushSyncRoom(code, store);
  setDeviceSyncCode(code);
  writeDeviceSyncMeta({ lastPushedAt: new Date().toISOString(), lastRemoteUpdatedAt: updatedAt });
  return formatSyncCode(code);
}

/** Join an existing room using a code from another device. */
export async function joinDeviceSyncRoom(code: string): Promise<RemoteSyncRow | null> {
  const formatted = formatSyncCode(code);
  const remote = await pullSyncRoom(formatted);
  setDeviceSyncCode(formatted);
  const meta: DeviceSyncMeta = {
    lastPulledAt: new Date().toISOString(),
    lastRemoteUpdatedAt: remote?.updatedAt,
  };
  writeDeviceSyncMeta(meta);
  return remote;
}

/** Push local store to the linked code. */
export async function syncPushNow(store: FetyStore): Promise<string> {
  const code = getDeviceSyncCode();
  if (!code) throw new Error("No sync code on this device. Create or join a sync room first.");
  const updatedAt = await pushSyncRoom(code, store);
  writeDeviceSyncMeta({
    ...readDeviceSyncMeta(),
    lastPushedAt: new Date().toISOString(),
    lastRemoteUpdatedAt: updatedAt,
  });
  return updatedAt;
}

/** Pull remote store if present. */
export async function syncPullNow(): Promise<RemoteSyncRow | null> {
  const code = getDeviceSyncCode();
  if (!code) throw new Error("No sync code on this device.");
  const remote = await pullSyncRoom(code);
  writeDeviceSyncMeta({
    ...readDeviceSyncMeta(),
    lastPulledAt: new Date().toISOString(),
    lastRemoteUpdatedAt: remote?.updatedAt,
  });
  return remote;
}