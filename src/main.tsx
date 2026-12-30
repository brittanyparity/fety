import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
// SUPABASE: import { CloudAuthProvider } from './context/CloudAuthProvider'
import './index.css'

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Missing #root element");
}

ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    {/* SUPABASE: wrap with <CloudAuthProvider> when sync is enabled (see src/lib/cloud/cloudConfig.ts) */}
    <App />
  </React.StrictMode>,
);

/** Vite HMR can leave #root empty after hot updates; one soft reload usually fixes it. */
if (import.meta.env.DEV) {
  window.setTimeout(() => {
    if (rootEl.childElementCount > 0) return;
    const reloadKey = "fety-dev-empty-root-reload";
    if (!sessionStorage.getItem(reloadKey)) {
      sessionStorage.setItem(reloadKey, "1");
      window.location.reload();
      return;
    }
    sessionStorage.removeItem(reloadKey);
    rootEl.innerHTML =
      '<p style="margin:0;padding:24px;font:15px/1.45 system-ui,sans-serif;color:#111">Fety did not start after reload. Hard-refresh this tab or restart the dev server (<code>corepack pnpm run dev</code>).</p>';
  }, 800);
}
