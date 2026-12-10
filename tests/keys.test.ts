import { describe, it, expect } from "vitest";
import nacl from "tweetnacl";
import { base32Decode, base32Encode, b64urlDecode, b64urlEncode } from "../src/lib/encoding.ts";
import { isWorkEmail, deriveKeyPair, formatPublicKey, generateCode, formatSecretKey, normalizePasskey, parsePublicKey, parseSecretKey } from "../src/lib/keys.ts";
import { emailLabel, open, seal } from "../src/lib/seal.ts";
import type { RevealPayload } from "../src/lib/seal.ts";

describe("encoding", () => {
  it("round-trips base32 for many lengths", () => {
    for (let n = 0; n < 70; n++) {
      const bytes = crypto.getRandomValues(new Uint8Array(n));
      expect(Array.from(base32Decode(base32Encode(bytes))!.slice(0, n))).toEqual(Array.from(bytes));
    }
  });
  it("round-trips base64url", () => {
    const bytes = crypto.getRandomValues(new Uint8Array(101));
    expect(Array.from(b64urlDecode(b64urlEncode(bytes)))).toEqual(Array.from(bytes));
  });
});

const ROUNDS = 1000; // the real site uses far more; tests only need it to be deterministic

describe("keys made from a passkey", () => {
  it("are the same every time for the same email and passkey", async () => {
    const a = await deriveKeyPair("Asha@X.com", "correct horse battery", ROUNDS);
    const b = await deriveKeyPair(" asha@x.com ", "correct horse battery", ROUNDS);
    expect(Array.from(b.secretKey)).toEqual(Array.from(a.secretKey));
    expect(formatPublicKey(b.publicKey)).toBe(formatPublicKey(a.publicKey));
  });
  it("ignore capitals, punctuation and extra spaces in the passkey", async () => {
    const a = await deriveKeyPair("a@x.com", "He is Kind,  and funny!", ROUNDS);
    const b = await deriveKeyPair("a@x.com", "he is kind and funny", ROUNDS);
    expect(formatPublicKey(a.publicKey)).toBe(formatPublicKey(b.publicKey));
    expect(normalizePasskey("  Great   Laugh!! ")).toBe("great laugh");
  });
  it("change if the email or the words change", async () => {
    const base = formatPublicKey((await deriveKeyPair("a@x.com", "password-one", ROUNDS)).publicKey);
    for (const [e, p] of [["b@x.com", "password-one"], ["a@x.com", "password-two"]]) {
      expect(formatPublicKey((await deriveKeyPair(e, p, ROUNDS)).publicKey)).not.toBe(base);
    }
  });
  it("look right, read back forgivingly, and catch typos", async () => {
    const pub = (await deriveKeyPair("a@x.com", "password-one", ROUNDS)).publicKey;
    const code = formatPublicKey(pub);
    expect(code).toMatch(/^SSP-[0-9A-Z]{5}(-[0-9A-Z]{1,5})+$/);
    expect(Array.from(parsePublicKey(code.toLowerCase().replace(/-/g, " "))!)).toEqual(Array.from(pub));
    const i = code.length - 3;
    const bad = code.slice(0, i) + (code[i] === "7" ? "8" : "7") + code.slice(i + 1);
    expect(parsePublicKey(bad)).toBeNull();
    expect(parsePublicKey("SSP-12345")).toBeNull();
    expect(parsePublicKey("nonsense")).toBeNull();
  });
});

describe("private keys", () => {
  it("read back forgivingly, catch typos, and lead to the same public key", async () => {
    const pair = await deriveKeyPair("a@x.com", "a long enough sentence", ROUNDS);
    const text = formatSecretKey(pair.secretKey);
    expect(text).toMatch(/^SSK-[0-9A-Z]{5}(-[0-9A-Z]{1,5})+$/);
    const back = parseSecretKey(text.toLowerCase().replace(/-/g, " "))!;
    expect(Array.from(back)).toEqual(Array.from(pair.secretKey));
    expect(Array.from(nacl.box.keyPair.fromSecretKey(back).publicKey)).toEqual(Array.from(pair.publicKey));
    const i = text.length - 3;
    const bad = text.slice(0, i) + (text[i] === "7" ? "8" : "7") + text.slice(i + 1);
    expect(parseSecretKey(bad)).toBeNull();
    expect(parseSecretKey(formatPublicKey(pair.publicKey))).toBeNull(); // a key code is not a private key
    expect(parsePublicKey(text)).toBeNull();
  });
});

describe("short codes", () => {
  it("never repeat", () => {
    const taken = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const c = generateCode(taken);
      expect(c).toMatch(/^SS-[0-9A-Z]{4}$/);
      expect(taken.has(c)).toBe(false);
      taken.add(c);
    }
  });
});

describe("locked boxes", () => {
  const payload: RevealPayload = { v: 1, giver: "Asha", receiver: "Ravi", team: "Data", ideas: ["Mug"], eventName: "T", revealAt: "2026-12-15T04:30:00.000Z", exchangeOn: "2026-12-22" };
  it("open with the right private key, and only that key", async () => {
    const a = await deriveKeyPair("a@x.com", "password-one", ROUNDS);
    const b = await deriveKeyPair("b@x.com", "password-one", ROUNDS);
    const box = seal(payload, a.publicKey);
    expect(open(box, a.secretKey)).toEqual(payload);
    expect(open(box, b.secretKey)).toBeNull();
  });
  it("cannot be opened with the public key code alone", async () => {
    const a = await deriveKeyPair("a@x.com", "password-one", ROUNDS);
    const box = seal(payload, a.publicKey);
    expect(open(box, a.publicKey)).toBeNull();
  });
  it("are padded so their size does not hint at a name", async () => {
    const k = (await deriveKeyPair("a@x.com", "password-one", ROUNDS)).publicKey;
    const small = seal(payload, k);
    const longer = seal({ ...payload, receiver: "Ravi Krishnamurthy Venkataraghavan" }, k);
    expect(small.c.length).toBe(longer.c.length);
  });
  it("label emails without showing them, the same way every time", () => {
    const salt = new Uint8Array(16).fill(7);
    expect(emailLabel("Asha@X.com ", salt)).toBe(emailLabel("asha@x.com", salt));
    expect(emailLabel("asha@x.com", salt)).not.toContain("asha");
  });
});

import { prefilledFormLink } from "../src/lib/form.ts";
describe("prefilled form link", () => {
  it("fills in the email and key code, encoded", () => {
    const url = prefilledFormLink(" a.b+c@accordion.com ", "SSP-1A2B-3C", "https://x/?a=EMAILHERE&b=KEYCODEHERE");
    expect(url).toBe("https://x/?a=a.b%2Bc%40accordion.com&b=SSP-1A2B-3C");
  });
});

describe("work email check", () => {
  it("accepts only the work domain", () => {
    expect(isWorkEmail("Priya.S@Accordion.com")).toBe(true);
    expect(isWorkEmail("priya@gmail.com")).toBe(false);
    expect(isWorkEmail("priya@evil-accordion.com")).toBe(false);
    expect(isWorkEmail("priya@accordion.com.evil.io")).toBe(false);
  });
});
