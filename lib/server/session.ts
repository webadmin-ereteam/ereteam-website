import "server-only";

import { SESSION_MAX_AGE_SECONDS, type Audience } from "./cookies";

type SessionPayload = { exp: number; epoch: number; aud: Audience };

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): ArrayBuffer {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(value.length + ((4 - (value.length % 4)) % 4), "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function getKey(): Promise<CryptoKey> {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET is not set. Add it to .env.local.");
  }
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

// Sign the credential version used for this login, so a concurrent password
// change cannot re-authorize a login verified against the previous password.
export async function createSessionToken(epoch: number, aud: Audience): Promise<string> {
  const payload: SessionPayload = { exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000, epoch, aud };
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await getKey();
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payloadB64));
  return `${payloadB64}.${toBase64Url(new Uint8Array(signature))}`;
}

// Proxy performs a quick check. Presales also checks revocation at data access.
export async function verifySessionToken(token: string | undefined | null, expectedAud: Audience): Promise<boolean> {
  return (await getSessionPayload(token, expectedAud)) !== null;
}

// Verifies signature + expiry the same way, but returns the decoded payload
// (including `epoch`) instead of a boolean, so a caller with DB access can
// additionally compare it against the current `AdminCredential.sessionEpoch`
// and reject a token issued before the most recent "sign out everywhere" /
// password change.
export async function getSessionPayload(token: string | undefined | null, expectedAud: Audience): Promise<SessionPayload | null> {
  if (!token || token.length > 4096 || !/^[\w-]+\.[\w-]{43}$/.test(token)) return null;
  const [payloadB64, sigB64] = token.split(".");
  if (!payloadB64 || !sigB64) return null;

  try {
    const key = await getKey();
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      fromBase64Url(sigB64),
      new TextEncoder().encode(payloadB64)
    );
    if (!valid) return null;

    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64)));
    if (!Number.isSafeInteger(payload.exp) || payload.exp <= Date.now()) return null;
    // Before audience tags, only Presales issued unscoped cookies. Keep those
    // working until their original expiry. Spark has always required its tag.
    const aud = payload.aud === undefined ? "presales" : payload.aud;
    if (aud !== expectedAud) return null;
    const epoch = payload.epoch === undefined ? 0 : payload.epoch;
    if (!Number.isSafeInteger(epoch) || epoch < 0) return null;
    return { exp: payload.exp, epoch, aud };
  } catch {
    return null;
  }
}
