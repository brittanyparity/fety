# PWA, updates, and one canonical URL

## Avoid stale home-screen apps

1. **`index.html` is not cached** — `vercel.json` sets `Cache-Control: no-cache` for `/` and `/index.html` so browsers fetch a fresh shell after deploy.
2. **`version.json`** — written at build time (`vite.config.ts`). The app polls it in production and shows **Refresh** when the deployed `build` id differs from the bundle you are running.
3. **Canonical URL** — set `VITE_APP_CANONICAL_ORIGIN=https://your-production-domain` on Vercel. Users on preview URLs are redirected (production) or warned (banner) to use one origin so `localStorage`, sync codes, and PWAs stay consistent.
4. **Backups** — Profile → **Your data** → full JSON backup before risky changes; pair with sync codes or cloud account sync.

## Environment variables (production)

| Variable | Purpose |
|----------|---------|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser API key |
| `VITE_SUPABASE_ACCOUNT_SYNC=true` | Phase 2 login + `fety_user_stores` sync |
| `VITE_APP_CANONICAL_ORIGIN` | Production URL (e.g. `https://fety.app`) |
| `VITE_FETY_LICENSE_GATE` | Etsy gate (`true` for buyer builds) |
| `VITE_ETSY_LICENSE_SECRET` | License HMAC secret (see `docs/ETSY_LICENSE.md`) |

Redeploy after changing `VITE_*` values.