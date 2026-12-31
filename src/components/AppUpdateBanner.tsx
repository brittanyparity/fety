import { useAppUpdateCheck } from "../hooks/useAppUpdateCheck";
import { canonicalOriginMismatch } from "../lib/canonicalOrigin";

export default function AppUpdateBanner() {
  const { updateAvailable, refreshApp } = useAppUpdateCheck();
  const originMismatch = typeof window !== "undefined" ? canonicalOriginMismatch() : null;

  if (!updateAvailable && !originMismatch) return null;

  return (
    <div className="fety-app-banners" role="region" aria-label="App notices">
      {originMismatch ? (
        <p className="fety-app-banner fety-app-banner--warn">
          You&apos;re on <strong>{originMismatch.current}</strong>. For sync and home-screen installs, use{" "}
          <a href={originMismatch.canonical}>{originMismatch.canonical}</a> so all devices share one URL.
        </p>
      ) : null}
      {updateAvailable ? (
        <p className="fety-app-banner fety-app-banner--update">
          A newer version of Fety is available.
          <button type="button" className="fety-app-banner-btn" onClick={refreshApp}>
            Refresh
          </button>
        </p>
      ) : null}
    </div>
  );
}