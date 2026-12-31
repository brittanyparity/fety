# Login, credentials, and cross-device sync

> **Sync codes (Phase 1):** works when `VITE_SUPABASE_*` is set and `fety_sync_rooms` exists — see **`docs/DEVICE_SYNC_SETUP.md`**. No login wiring required.

> **Email login sync (Phase 2):** set `VITE_SUPABASE_ACCOUNT_SYNC=true` and run `supabase/schema.sql`. `CloudAuthProvider` and account sync are wired in `main.tsx` / `App.tsx`.

Fety stores financial data in the browser (`localStorage`) by default. For **sync codes**, use `fety_sync_rooms`. For **automatic sync with an account**, enable **Supabase Auth** and the `fety_user_stores` table (Phase 2 below).

## What ships in the app

| Layer | Location |
|--------|----------|
| Auth UI | Splash **Log in** / **Create account & set up** |
| Session | `@supabase/supabase-js` (persisted refresh token in the browser) |
| Sync | `useCloudStoreSync` — pull on login, debounced push after edits |
| Data shape | Full `FetyStore` JSON (version 1), same migrations as local |

Without `VITE_SUPABASE_*` **and** `VITE_SUPABASE_ACCOUNT_SYNC=true`, splash login explains that only **local setup** and **sync codes** are available.

## Setup (about 15 minutes)

1. Create a [Supabase](https://supabase.com) project.
2. **Authentication → Providers** — enable **Email** (and **Google** if you want “Continue with Google” on splash).
   - Google: create OAuth credentials in [Google Cloud Console](https://console.cloud.google.com/), add authorized redirect URI from Supabase (**Authentication → Google → Callback URL**).
   - Supabase **URL configuration**: add redirect URLs for your app (`http://localhost:5190/`, production `https://…/`).
3. **SQL Editor** — run `supabase/schema.sql` from this repo (table + RLS).
4. **Project Settings → API** — copy Project URL and **anon public** key.
5. In the repo root, create `.env.local`:

```bash
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_SUPABASE_ACCOUNT_SYNC=true
```

6. Restart the dev server and rebuild for production so Vite picks up `VITE_*` vars.

See also **`docs/PWA_AND_DEPLOY.md`** (cache, `version.json`, canonical URL) and **`docs/ETSY_LICENSE.md`**.

## User flows

- **New user:** Splash → Create account (email/password) → onboarding → data pushes to cloud after setup completes.
- **Returning user:** Log in → cloud store downloads → dashboard (skips splash if already onboarded).
- **Local only:** “Set up locally (no account)” — unchanged behavior.

## Security notes

- The **anon key** is public in the client; **RLS** restricts each user to their own `fety_user_stores` row.
- Do **not** put service-role keys in the frontend.
- Passwords are handled by Supabase Auth (hashed server-side).
- Sync sends the full store JSON over HTTPS — treat Supabase as your data processor and enable MFA on the Supabase org for production.

## Limitations (v1)

- **Last-write-wins** per device (no merge冲突 UI yet).
- **No offline queue** beyond localStorage; edits sync when online.
- Chat messages and planner state sync with the blob if present in `FetyStore`.
- Email confirmation depends on your Supabase auth settings.

## Next steps (backlog)

- Conflict resolution UI when `updated_at` diverges
- Encrypt sensitive fields client-side (optional)
- OAuth (Apple / Google)
- Per-device names and session management
- Migrate from JSON blob to normalized tables if you outgrow single-blob sync
