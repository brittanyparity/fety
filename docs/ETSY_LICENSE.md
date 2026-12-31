# Etsy license keys

Buyers unlock Fety with a key delivered from your Etsy listing (PDF or message). Validation is client-side HMAC — no server round-trip required.

## Production build flags

In Vercel (or `.env.local`):

```bash
VITE_FETY_LICENSE_GATE=true
VITE_ETSY_LICENSE_SECRET=your-long-random-secret
```

- **Gate on:** new setup and explore require a valid key — use splash **Etsy buyers** (license field). **Home** stays open for general visitors.
- **Secret:** used only at build time to validate keys (`FETY-XXXX-XXXX-XXXX-XXXX`). Never commit the secret. Generate keys offline with `generateEtsyLicenseKey` in `src/lib/etsyLicense.ts` (run in a local script with the same secret).

Development: without `VITE_ETSY_LICENSE_SECRET`, keys validate in `DEV` only. With the gate flag off, the app skips the license screen.

## With account sync (Phase 2)

License unlocks the app on a device; **email login** (`VITE_SUPABASE_ACCOUNT_SYNC=true`) syncs planner data to `fety_user_stores`. A buyer can license first, then create an account under Profile for automatic sync across devices.

## Sync codes

Etsy buyers can still use **Phase 1 sync codes** without an account — useful before they sign up or for sharing between personal devices.