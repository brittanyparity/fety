#!/usr/bin/env node
/**
 * Confirms Supabase anon access to fety_sync_rooms (Phase 1 sync codes).
 * Loads VITE_* from .env.local via Node --env-file (see package.json script).
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.VITE_SUPABASE_URL?.trim();
const publishableKey =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.VITE_SUPABASE_ANON_KEY?.trim();

if (!url || !publishableKey) {
  console.error("Missing VITE_SUPABASE_URL or a browser key.");
  console.error("Set VITE_SUPABASE_PUBLISHABLE_KEY (sb_publishable_…) or legacy VITE_SUPABASE_ANON_KEY.");
  process.exit(1);
}

const supabase = createClient(url, publishableKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const testRoomId = "fety-verify-" + Date.now().toString(36);
const payload = { version: 1, probe: true };

const { error: upsertError } = await supabase
  .from("fety_sync_rooms")
  .upsert(
    { room_id: testRoomId, store: payload, updated_at: new Date().toISOString() },
    { onConflict: "room_id" },
  );

if (upsertError) {
  console.error("Device sync check failed on upsert:");
  console.error(upsertError.message);
  console.error("Did you run supabase/fety_sync_rooms.sql in the Supabase SQL editor?");
  process.exit(1);
}

const { data, error: selectError } = await supabase
  .from("fety_sync_rooms")
  .select("room_id")
  .eq("room_id", testRoomId)
  .maybeSingle();

if (selectError || !data) {
  console.error("Device sync check failed on select:", selectError?.message ?? "no row");
  process.exit(1);
}

await supabase.from("fety_sync_rooms").delete().eq("room_id", testRoomId);

console.log("Device sync OK — fety_sync_rooms is reachable with your anon key.");