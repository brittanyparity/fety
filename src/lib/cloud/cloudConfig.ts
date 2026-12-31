import { isAccountCloudSyncFeatureEnabled } from "./accountSyncEnabled";
import { readSupabaseProjectUrl, readSupabasePublishableKey } from "./supabaseEnv";

export type CloudConfig = {
  supabaseUrl: string;
  supabaseAnonKey: string;
};

export function readCloudConfig(): CloudConfig | null {
  if (!isAccountCloudSyncFeatureEnabled()) return null;
  const url = readSupabaseProjectUrl();
  const anonKey = readSupabasePublishableKey();
  if (!url || !anonKey) return null;
  return { supabaseUrl: url, supabaseAnonKey: anonKey };
}

export function isCloudSyncEnabled(): boolean {
  return readCloudConfig() != null;
}
