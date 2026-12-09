// Locked boxes: each person's pairing is locked with their public key code (a sealed box).
// Only the matching private key, which only that person can make, can open it.

import nacl from "tweetnacl";
import { b64decode, b64encode, concatBytes, fromUtf8, toHex, utf8 } from "./encoding.ts";
import { normalizeEmail } from "./keys.ts";

export interface SealedBox {
  e: string; // one-time public key of the lock
  n: string; // nonce
  c: string; // ciphertext
}

export interface RevealPayload {
  v: 1;
  giver: string;
  receiver: string;
  team: string;
  ideas: string[];
  eventName: string;
  revealAt: string;
  exchangeOn: string;
}

const PAD_TO = 512;

export function seal(payload: RevealPayload, recipientPublicKey: Uint8Array): SealedBox {
  const nonce = nacl.randomBytes(nacl.box.nonceLength);
  const one = nacl.box.keyPair(); // used once, then forgotten, so even the organizer cannot reopen a box
  const json = utf8(JSON.stringify(payload));
  // Pad so the size of the box does not hint at the length of a name.
  const padded = new Uint8Array(Math.ceil((json.length + 1) / PAD_TO) * PAD_TO).fill(32);
  padded.set(json);
  return { e: b64encode(one.publicKey), n: b64encode(nonce), c: b64encode(nacl.box(padded, nonce, recipientPublicKey, one.secretKey)) };
}

export function open(box: SealedBox, secretKey: Uint8Array): RevealPayload | null {
  try {
    const plain = nacl.box.open(b64decode(box.c), b64decode(box.n), b64decode(box.e), secretKey);
    if (!plain) return null;
    return JSON.parse(fromUtf8(plain).trimEnd()) as RevealPayload;
  } catch {
    return null;
  }
}

/** Scrambled lookup label for an email, so the published file contains no readable emails. */
export function emailLabel(email: string, salt: Uint8Array): string {
  return toHex(nacl.hash(concatBytes(salt, utf8("|" + normalizeEmail(email)))).slice(0, 16));
}

export function randomSalt(): Uint8Array {
  return nacl.randomBytes(16);
}
