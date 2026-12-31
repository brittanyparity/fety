# Device sync (sync codes) — Phase 1

Sync codes let users move the same `FetyStore` between phone, tablet, and desktop **without email login**. This uses the `fety_sync_rooms` table only. Account login sync (Phase 2) is separate — see `AUTH_AND_SYNC.md`.

**Before you start:** export a full JSON backup (Profile → Your data). Your local data is not deleted when you enable sync.

## 1. Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** → **New query**.
3. Paste the contents of `supabase/fety_sync_rooms.sql` from this repo and **Run**.
4. Confirm **Table Editor** shows `fety_sync_rooms` with columns `room_id`, `store`, `updated_at`.

You do **not** need Email auth or `supabase/schema.sql` for sync codes.

## 2. API keys (local dev)

Supabase is moving from legacy **anon** / **service_role** JWT keys to **publishable** (`sb_publishable_…`) and **secret** (`sb_secret_…`) keys. For Fety in the browser, use the **publishable** key only — same privileges as `anon`, same RLS. Both key types work during migration ([Supabase migration guide](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys)).

**Where to find values**

| Value | Where in Supabase |
|--------|-------------------|
| **Project URL** | Dashboard **Connect** (top of project home), or **Project Settings → API** → **Project URL** — looks like `https://abcdefghij.supabase.co` |
| **Publishable key** | **Project Settings → API Keys** → tab **Publishable and secret API keys** → **default** publishable key. If prompted, click **Create new API keys** first. |
| **Do not use** | **Secret** key (`sb_secret_…`) or **service_role** in the app — server-only, bypasses RLS. |

In the repo root, `.env.local`:

```bash
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Legacy fallback (optional until 2027): `VITE_SUPABASE_ANON_KEY=eyJ…` instead of publishable.

Restart the dev server completely so Vite loads `VITE_*` vars.

**Splash says sync is not configured?** The app reads keys at **build time** (`VITE_*` embedded in JS) and, if those are missing, fetches `/fety-host-config.json`. During `pnpm run dev` / `vite preview`, that JSON is generated automatically from `.env.local`. On **Vercel**, set the same `VITE_*` variables in the project settings and **redeploy** (a redeploy is required — changing env alone does not update an old bundle). Optional fallback: copy `public/fety-host-config.json.example` to `public/fety-host-config.json`, fill in values, and deploy that file (publishable key is public).

## 3. Verify from terminal

```bash
corepack pnpm run verify:device-sync
```

You should see `Device sync OK` — table reachable with the anon key.

## 4. Verify in the app

1. Open **Profile** (desktop nav or mobile settings).
2. Find **Use on another device** — the yellow “not wired up” notice should be gone.
3. Tap **Create sync code** and **save the code** (password manager or notes).
4. **Share code** sends short steps plus a **tappable link** (`?fety_sync=…`). **Tap the code** on screen to copy only the characters.
5. Tap **Upload from this device** — you should see a success message and “Last upload …”.

On another device or browser profile (same production URL):

1. Tap the **shared link**, or paste the whole text message into the sync field — Fety extracts the code — then **Connect** / **Download** (upload from the device with the latest data first if needed).

## 5. Production (Vercel / hosted build)

Add the same variables in the host’s environment settings, then redeploy:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (or legacy `VITE_SUPABASE_ANON_KEY`)

## How it works

- The user’s **sync code** is never stored on the server. Only a **SHA-256 hash** (`room_id`) is used as the row key.
- Each room holds one JSON blob (same shape as localStorage).
- Sync is **manual** (upload / download). Last upload wins for that room.
- Sync codes use `deviceSyncConfig.ts` without account login. Phase 2 account sync is separate — set `VITE_SUPABASE_ACCOUNT_SYNC=true` and run `supabase/schema.sql` (`docs/AUTH_AND_SYNC.md`).

## Security (MVP)

`fety_sync_rooms` allows anon read/write when you know the `room_id`. Anyone who guesses or obtains a sync code can read that room’s data. Treat codes like passwords; tighten RLS or use an Edge Function before wide public launch if abuse becomes an issue.

## Troubleshooting

| Symptom | Fix |
|--------|-----|
| “Not wired up” in Profile | Missing env vars or dev server not restarted after adding `.env.local`. |
| `verify:device-sync` fails with permission / RLS | Re-run `fety_sync_rooms.sql` (includes `GRANT` lines). |
| Upload works, download empty | No upload yet for that code, or wrong code. |
| Two URLs (preview vs prod) | Different origins = different localStorage; use sync code between them. |