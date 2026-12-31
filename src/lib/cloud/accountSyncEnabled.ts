/** Phase 2 account login + `fety_user_stores` sync (separate from Phase 1 sync codes). */
export function isAccountCloudSyncFeatureEnabled(): boolean {
  const flag = String(import.meta.env.VITE_SUPABASE_ACCOUNT_SYNC ?? "").trim().toLowerCase();
  return flag === "true" || flag === "1" || flag === "on";
}