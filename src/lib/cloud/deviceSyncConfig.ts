import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseClientConfigured, readSupabaseProjectUrl, readSupabasePublishableKey } from "./supabaseEnv";

let deviceClient: SupabaseClient | null = null;

/** Device sync can use Supabase without turning on email/password cloud auth. */
export function isDeviceSyncConfigured(): boolean {
  return isSupabaseClientConfigured();
}

export function getDeviceSyncSupabase(): SupabaseClient | null {
  const url = readSupabaseProjectUrl();
  const publishableKey = readSupabasePublishableKey();
  if (!url || !publishableKey) return null;
  if (!deviceClient) {
    deviceClient = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return deviceClient;
}