/**
 * Supabase client URL + browser-safe API key.
 * Prefer VITE_SUPABASE_PUBLISHABLE_KEY (sb_publishable_…); legacy anon JWT still works until ~2027.
 *
 * Values come from Vite env at build time, with optional runtime overlay from /fety-host-config.json
 * (served in dev/preview from .env.local, or deployed as a static file when needed).
 */

export type SupabaseHostConfig = {
  supabaseUrl: string;
  publishableKey: string;
};

let hostOverlay: SupabaseHostConfig | null = null;

export function applySupabaseHostOverlay(config: SupabaseHostConfig | null): void {
  hostOverlay = config;
}

export function readSupabaseProjectUrl(): string | null {
  const url = hostOverlay?.supabaseUrl || import.meta.env.VITE_SUPABASE_URL?.trim();
  return url || null;
}

/** Low-privilege key for browser / Vite client. Never use the secret key here. */
export function readSupabasePublishableKey(): string | null {
  if (hostOverlay?.publishableKey) return hostOverlay.publishableKey;
  const publishable = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (publishable) return publishable;
  const legacyAnon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  return legacyAnon || null;
}

export function isSupabaseClientConfigured(): boolean {
  return Boolean(readSupabaseProjectUrl() && readSupabasePublishableKey());
}

/** Load /fety-host-config.json when build-time VITE_* vars are missing. Call once before rendering App. */
export async function ensureSupabaseHostConfig(): Promise<void> {
  if (isSupabaseClientConfigured()) return;
  const controller = new AbortController();
  const timeoutMs = 5000;
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch("/fety-host-config.json", {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return;
    const data = (await res.json()) as Partial<SupabaseHostConfig & { publishableKey: string }>;
    const supabaseUrl = data.supabaseUrl?.trim();
    const publishableKey = data.publishableKey?.trim();
    if (supabaseUrl && publishableKey) {
      hostOverlay = { supabaseUrl, publishableKey };
    }
  } catch {
    /* offline, missing file, or timed out */
  } finally {
    window.clearTimeout(timer);
  }
}

export function syncSetupHelpMessage(): string {
  if (isSupabaseClientConfigured()) return "";
  if (import.meta.env.DEV) {
    return "Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local in the project root, then restart the dev server (pnpm run dev).";
  }
  return "Add those same variables to your hosting provider (e.g. Vercel) and redeploy, or ship a public/fety-host-config.json file — see docs/DEVICE_SYNC_SETUP.md.";
}