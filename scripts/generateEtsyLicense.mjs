#!/usr/bin/env node
/**
 * Generate Etsy license keys for buyers. Run locally — never commit VITE_ETSY_LICENSE_SECRET.
 *
 *   FETY_LICENSE_SECRET=your-secret node scripts/generateEtsyLicense.mjs 5
 */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BODY_LEN = 12;
const CHECK_LEN = 4;

async function checksum4(body, secret) {
  const data = new TextEncoder().encode(`fety-etsy-license-v1:${body}:${secret}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(hash);
  let out = "";
  for (let i = 0; i < CHECK_LEN; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function formatKey(payload) {
  const chunks = payload.match(/.{1,4}/g) ?? [];
  return `FETY-${chunks.join("-")}`;
}

async function generateOne(secret) {
  let body = "";
  for (let i = 0; i < BODY_LEN; i++) {
    body += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  const check = await checksum4(body, secret);
  return formatKey(body + check);
}

const secret = process.env.FETY_LICENSE_SECRET || process.env.VITE_ETSY_LICENSE_SECRET;
const count = Math.max(1, parseInt(process.argv[2] ?? "1", 10));

if (!secret?.trim()) {
  console.error("Set FETY_LICENSE_SECRET (same value as VITE_ETSY_LICENSE_SECRET in your production build).");
  process.exit(1);
}

for (let i = 0; i < count; i++) {
  console.log(await generateOne(secret.trim()));
}