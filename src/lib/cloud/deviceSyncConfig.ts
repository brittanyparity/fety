import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let deviceClient: SupabaseClient | null = null;

/** Device sync can use Supabase without turning on email/password cloud auth. */
export function isDeviceSyncConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  return Boolean(url && anonKey);
}

export function getDeviceSyncSupabase(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  if (!deviceClient) {
    deviceClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return deviceClient;
}