// Each person makes their own key pair in their own browser.
//
// They answer one question. Together with their work email the answer produces a key pair, so a lost key can be made again. The public half
// (a "key code" starting SSP-) goes into the form. The private half (starting SSK-) is shown once to its owner and never stored or sent anywhere: it is
// made again from the same email and answer if it is lost. The organizer only ever sees the public code,
// which can lock a match but cannot open one.

import nacl from "tweetnacl";
import { base32Decode, base32Encode, concatBytes, groupChars, utf8 } from "./encoding.ts";
import { EMAIL_DOMAIN, KEY_KDF_ROUNDS } from "./config.ts";

const PUBLIC_PREFIX = "SSP";
const SECRET_PREFIX = "SSK";
const CODE_PREFIX = "SS";
const PUBLIC_BYTES = 32;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

/** Lower case, no punctuation, single spaces, so "Great Laugh!" and "great laugh" give the same key. */
export function normalizePasskey(passkey: string): string {
  return passkey.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
}

export interface KeyPair {
  publicKey: Uint8Array;
  secretKey: Uint8Array;
}

/** Same email + passkey always give the same key pair. Slow on purpose, to make guessing expensive. */
export async function deriveKeyPair(email: string, passkey: string, rounds = KEY_KDF_ROUNDS): Promise<KeyPair> {
  const material = utf8(normalizePasskey(passkey));
  const base = await crypto.subtle.importKey("raw", material as BufferSource, "PBKDF2", false, ["deriveBits"]);
  const salt = utf8("accordion-secret-santa/v3|" + normalizeEmail(email));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: rounds }, base, 256);
  const pair = nacl.box.keyPair.fromSecretKey(new Uint8Array(bits));
  return { publicKey: pair.publicKey, secretKey: pair.secretKey };
}

function checksum(payload: Uint8Array): Uint8Array {
  return nacl.hash(concatBytes(utf8(PUBLIC_PREFIX), payload)).slice(0, 2);
}

/** The key code people paste into the form, for example SSP-1A2B3-... */
export function formatPublicKey(publicKey: Uint8Array): string {
  return `${PUBLIC_PREFIX}-${groupChars(base32Encode(concatBytes(publicKey, checksum(publicKey))))}`;
}

/** Reads a key code back. Returns null if it is incomplete or mistyped (the built-in check catches typos). */
export function parsePublicKey(text: string): Uint8Array | null {
  const upper = text.toUpperCase().replace(/\s/g, "");
  if (!upper.startsWith(PUBLIC_PREFIX)) return null;
  const bytes = base32Decode(upper.slice(PUBLIC_PREFIX.length));
  if (!bytes || bytes.length < PUBLIC_BYTES + 2) return null;
  const payload = bytes.slice(0, PUBLIC_BYTES);
  const check = bytes.slice(PUBLIC_BYTES, PUBLIC_BYTES + 2);
  const expected = checksum(payload);
  return check[0] === expected[0] && check[1] === expected[1] ? payload : null;
}

function secretChecksum(secret: Uint8Array): Uint8Array {
  return nacl.hash(concatBytes(utf8(SECRET_PREFIX), secret)).slice(0, 2);
}

/** The private key as text (SSK-...), shown once to its owner. It leads to the key code, never the other way round. */
export function formatSecretKey(secretKey: Uint8Array): string {
  return `${SECRET_PREFIX}-${groupChars(base32Encode(concatBytes(secretKey, secretChecksum(secretKey))))}`;
}

/** Reads a private key back. Returns null if it is incomplete or mistyped. */
export function parseSecretKey(text: string): Uint8Array | null {
  const upper = text.toUpperCase().replace(/\s/g, "");
  if (!upper.startsWith(SECRET_PREFIX)) return null;
  const bytes = base32Decode(upper.slice(SECRET_PREFIX.length));
  if (!bytes || bytes.length < PUBLIC_BYTES + 2) return null;
  const secret = bytes.slice(0, PUBLIC_BYTES);
  const check = bytes.slice(PUBLIC_BYTES, PUBLIC_BYTES + 2);
  const expected = secretChecksum(secret);
  return check[0] === expected[0] && check[1] === expected[1] ? secret : null;
}

/** A short random label such as SS-K7QM. Pass the codes already in use to avoid repeats. */
export function generateCode(taken: ReadonlySet<string>): string {
  for (;;) {
    const code = `${CODE_PREFIX}-${base32Encode(nacl.randomBytes(3)).slice(0, 4)}`;
    if (!taken.has(code)) return code;
  }
}

/** True when the email belongs to the allowed work domain (or no domain is required). */
export function isWorkEmail(email: string, domain: string = EMAIL_DOMAIN): boolean {
  return !domain || normalizeEmail(email).endsWith("@" + domain.toLowerCase());
}
