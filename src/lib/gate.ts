/**
 * Organizer password gate.
 *
 * This is a convenience lock for the organizer screens, NOT strong security: the site is static, so everything
 * runs in the browser. It keeps colleagues from wandering into the organizer area. The default password is stored
 * only as a salted PBKDF2 hash. A changed password is stored as a hash in this browser's localStorage.
 */
const DEFAULT_SALT = "accordion-secret-santa/organizer-gate/default";
const DEFAULT_HASH = "c0a4ffa6b2ec094d5f4f8454f75293a16053212dce1dccda19b646ee7c6889f2";
const ROUNDS = 150000;
const STORE_KEY = "ss-organizer-gate-v1";
const SESSION_KEY = "ss-organizer-unlocked";
const PASS_KEY = "ss-organizer-pass"; // kept for this tab only, so Publish can reuse the sign-in password
export const MIN_PASSWORD_LENGTH = 8;

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hash(password: string, salt: string): Promise<string> {
  const base = await crypto.subtle.importKey("raw", enc.encode(password) as BufferSource, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt) as BufferSource, iterations: ROUNDS }, base, 256);
  return toHex(bits);
}

function stored(): { salt: string; hash: string } | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return typeof v?.salt === "string" && typeof v?.hash === "string" ? v : null;
  } catch {
    return null;
  }
}

export function isUnlocked(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function lock(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(PASS_KEY);
  } catch {
    /* ignore */
  }
}

export function usesDefaultPassword(): boolean {
  return stored() === null;
}

async function matches(password: string): Promise<boolean> {
  const s = stored();
  return (await hash(password, s?.salt ?? DEFAULT_SALT)) === (s?.hash ?? DEFAULT_HASH);
}

export async function unlock(password: string): Promise<boolean> {
  if (!(await matches(password))) return false;
  try {
    sessionStorage.setItem(SESSION_KEY, "1");
    sessionStorage.setItem(PASS_KEY, password);
  } catch {
    /* ignore */
  }
  return true;
}

export async function changePassword(current: string, next: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await matches(current))) return { ok: false, error: "The current password is not correct." };
  if (next.length < MIN_PASSWORD_LENGTH) return { ok: false, error: `Use at least ${MIN_PASSWORD_LENGTH} characters.` };
  if (next === current) return { ok: false, error: "The new password is the same as the current one." };
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)).buffer as ArrayBuffer);
  localStorage.setItem(STORE_KEY, JSON.stringify({ salt, hash: await hash(next, salt) }));
  try {
    sessionStorage.setItem(PASS_KEY, next);
  } catch {
    /* ignore */
  }
  return { ok: true };
}

/** The password typed at sign-in (this tab only). Sent to the server when publishing. */
export function sessionPassword(): string {
  try {
    return sessionStorage.getItem(PASS_KEY) ?? "";
  } catch {
    return "";
  }
}
