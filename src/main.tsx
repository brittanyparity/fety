import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { enforceCanonicalOrigin } from './lib/canonicalOrigin'
import { ensureSupabaseHostConfig } from './lib/cloud/supabaseEnv'
import { CloudAuthProvider } from './context/CloudAuthProvider'
import './index.css'

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Missing #root element");
}

let bootFinished = false;

async function boot() {
  try {
    await ensureSupabaseHostConfig();
    enforceCanonicalOrigin();
    ReactDOM.createRoot(rootEl).render(
      <React.StrictMode>
        <CloudAuthProvider>
          <App />
        </CloudAuthProvider>
      </React.StrictMode>,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    rootEl.innerHTML = `<p style="margin:0;padding:24px;font:15px/1.45 system-ui,sans-serif;color:#111">Fety could not start: ${message}</p>`;
    console.error(err);
  } finally {
    bootFinished = true;
  }
}

void boot();

/** Vite HMR can leave #root empty after hot updates; one soft reload usually fixes it. */
if (import.meta.env.DEV) {
  window.setTimeout(() => {
    if (bootFinished && rootEl.childElementCount > 0) return;
    if (!bootFinished) return;
    const reloadKey = "fety-dev-empty-root-reload";
    if (!sessionStorage.getItem(reloadKey)) {
      sessionStorage.setItem(reloadKey, "1");
      window.location.reload();
      return;
    }
    sessionStorage.removeItem(reloadKey);
    rootEl.innerHTML =
      '<p style="margin:0;padding:24px;font:15px/1.45 system-ui,sans-serif;color:#111">Fety did not start after reload. Hard-refresh this tab or restart the dev server (<code>corepack pnpm run dev</code>).</p>';
  }, 3500);
}
