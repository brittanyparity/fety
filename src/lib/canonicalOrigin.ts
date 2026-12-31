/** Production canonical site URL (e.g. https://fety.app) — keeps PWA + sync on one origin. */
export function readCanonicalOrigin(): string | null {
  const raw = String(import.meta.env.VITE_APP_CANONICAL_ORIGIN ?? "").trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

export function canonicalOriginMismatch(): { canonical: string; current: string } | null {
  if (import.meta.env.DEV) return null;
  const canonical = readCanonicalOrigin();
  if (!canonical) return null;
  const current = window.location.origin;
  if (current === canonical) return null;
  return { canonical, current };
}

/** Redirect preview/staging hosts to the canonical production URL (same path + query). */
export function enforceCanonicalOrigin(): void {
  const mismatch = canonicalOriginMismatch();
  if (!mismatch) return;
  const url = new URL(window.location.href);
  url.protocol = new URL(mismatch.canonical).protocol;
  url.host = new URL(mismatch.canonical).host;
  window.location.replace(url.toString());
}