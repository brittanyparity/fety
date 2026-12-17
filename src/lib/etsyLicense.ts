import type { EtsyLicenseRecord, UserProfile } from "../types/fety";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Body length before checksum (checksum is 4 chars appended). */
const LICENSE_BODY_LEN = 12;
const LICENSE_CHECK_LEN = 4;
const LICENSE_TOTAL_LEN = LICENSE_BODY_LEN + LICENSE_CHECK_LEN;

export function isLicenseGateEnabled(): boolean {
  const flag = String(import.meta.env.VITE_FETY_LICENSE_GATE ?? "").trim().toLowerCase();
  if (flag === "false" || flag === "0" || flag === "off") return false;
  if (flag === "true" || flag === "1" || flag === "on") return true;
  return Boolean(import.meta.env.VITE_ETSY_LICENSE_SECRET?.trim());
}

export function isEtsyLicenseActive(profile: UserProfile): boolean {
  return Boolean(profile.etsyLicense?.validatedAtISO);
}

export function formatLicenseKey(raw: string): string {
  const n = normalizeLicensePayload(raw);
  if (!n) return raw.trim().toUpperCase();
  const chunks = n.match(/.{1,4}/g) ?? [];
  return `FETY-${chunks.join("-")}`;
}

/** Strip prefix and separators; return 16-char payload or null. */
export function normalizeLicensePayload(raw: string): string | null {
  let s = raw.trim().toUpperCase().replace(/^FETY-?/, "");
  s = s.replace(/[^A-Z0-9]/g, "");
  if (s.length !== LICENSE_TOTAL_LEN) return null;
  if (![...s].every((c) => ALPHABET.includes(c))) return null;
  return s;
}

async function checksum4(body: string, secret: string): Promise<string> {
  const data = new TextEncoder().encode(`fety-etsy-license-v1:${body}:${secret}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(hash);
  let out = "";
  for (let i = 0; i < LICENSE_CHECK_LEN; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

export async function validateEtsyLicenseKey(raw: string): Promise<{ valid: boolean; error?: string }> {
  const payload = normalizeLicensePayload(raw);
  if (!payload) {
    return { valid: false, error: "Enter the full key from your Etsy download (format FETY-XXXX-XXXX-XXXX)." };
  }
  const secret = import.meta.env.VITE_ETSY_LICENSE_SECRET?.trim();
  if (!secret) {
    if (import.meta.env.DEV) {
      return { valid: true };
    }
    return { valid: false, error: "License checking is not configured in this build." };
  }
  const body = payload.slice(0, LICENSE_BODY_LEN);
  const check = payload.slice(LICENSE_BODY_LEN);
  const expected = await checksum4(body, secret);
  if (check !== expected) {
    return { valid: false, error: "That key does not match our records. Check for typos or use the key from your Etsy files." };
  }
  return { valid: true };
}

export async function activateEtsyLicenseKey(raw: string): Promise<
  | { ok: true; record: EtsyLicenseRecord }
  | { ok: false; error: string }
> {
  const result = await validateEtsyLicenseKey(raw);
  if (!result.valid) {
    return { ok: false, error: result.error ?? "Invalid license key." };
  }
  const payload = normalizeLicensePayload(raw)!;
  const formatted = formatLicenseKey(payload);
  return {
    ok: true,
    record: {
      validatedAtISO: new Date().toISOString(),
      hint: formatted.slice(-4),
      keyFingerprint: await fingerprintKey(payload),
    },
  };
}

async function fingerprintKey(payload: string): Promise<string> {
  const data = new TextEncoder().encode(`fety-etsy-fp:${payload}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Generate a key (run locally with secret — do not ship secret to buyers). */
export async function generateEtsyLicenseKey(secret: string): Promise<string> {
  let body = "";
  for (let i = 0; i < LICENSE_BODY_LEN; i++) {
    body += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  const check = await checksum4(body, secret);
  return formatLicenseKey(body + check);
}