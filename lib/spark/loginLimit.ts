import "server-only";
import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import { privateBlobForUpdate } from "@/lib/private-blob";
import { prisma } from "@/lib/presales/db";
import { consumeRateLimitBucket } from "@/lib/rateLimit";

const limit = 6;
const windowMs = 10 * 60_000;
const path = "spark/v1/login-limit.json";
const databaseKey = "login-failures:spark";
type Counter = { start: number; attempts: string[] };
type Result = { status: "authorized" | "invalid" | "unavailable" }
  | { status: "locked"; retryAfterMinutes: number };

function locked(remainingMs: number): Result {
  return { status: "locked", retryAfterMinutes: Math.max(1, Math.ceil(remainingMs / 60_000)) };
}

// A reservation counts as a failure until verification succeeds. Each write
// compares the exact previous version, including on first creation. Keep only
// random reservation IDs, never passwords, IP addresses or session data.
async function changeCounter(start: number, id: string, clear: boolean) {
  let failedVersion: string | null | undefined;
  for (let attempt = 0; attempt <= limit; attempt++) {
    if (Date.now() >= start + windowMs) return clear ? "done" : "unavailable";
    const file = await privateBlobForUpdate(path, 3000);
    const version = file?.blob.etag ?? null;
    if (file && (!version || file.blob.size > 1024)) return "unavailable";
    const state: Counter = file ? await new Response(file.stream).json() : { start, attempts: [] };
    if (!Number.isSafeInteger(state.start) || state.start % windowMs !== 0 || state.start > start
      || !Array.isArray(state.attempts) || state.attempts.length > limit
      || state.attempts.some(value => typeof value !== "string" || value.length !== 36)
      || new Set(state.attempts).size !== state.attempts.length) return "unavailable";

    const attempts = state.start === start ? state.attempts : [];
    const index = attempts.indexOf(id);
    if (clear) {
      if (!file || state.start !== start) return "unavailable";
      // A newer success may already have cleared this reservation. Preserve
      // all attempts started after this particular successful login.
      if (index < 0) return "done";
      attempts.splice(0, index + 1);
    } else {
      if (index >= 0) return "done";
      if (attempts.length >= limit) return "locked";
      attempts.push(id);
    }

    if (failedVersion === version) return "unavailable";
    try {
      await put(path, JSON.stringify({ start, attempts }), {
        access: "private", contentType: "application/json", addRandomSuffix: false,
        ...(version ? { allowOverwrite: true, ifMatch: version } : { allowOverwrite: false }),
        abortSignal: AbortSignal.timeout(3000),
      });
      return "done";
    } catch {
      // A competing writer or a lost acknowledgement requires a fresh read.
      failedVersion = version;
    }
  }
  return "unavailable";
}

export async function verifySparkLogin(verify: () => Promise<boolean>): Promise<Result> {
  const start = Math.floor(Date.now() / windowMs) * windowMs;
  try {
    // Choose once by configuration. Neon going offline or coming back must
    // never grant a fresh window. A failed Blob operation cannot switch stores.
    if (process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
      const id = randomUUID();
      const reservation = await changeCounter(start, id, false);
      if (reservation === "locked") return locked(start + windowMs - Date.now());
      if (reservation !== "done") return { status: "unavailable" };
      if (!await verify()) return { status: "invalid" };
      if (await changeCounter(start, id, true) !== "done") return { status: "unavailable" };
    } else {
      // Environments without a private store keep the existing atomic bucket.
      const reservation = await consumeRateLimitBucket(prisma, databaseKey, limit, windowMs);
      if (reservation.unavailable) return { status: "unavailable" };
      if (!reservation.allowed) return locked(reservation.retryAfterSeconds * 1000);
      if (!await verify()) return { status: "invalid" };
      await prisma.rateLimitBucket.deleteMany({ where: { key: databaseKey, windowStart: new Date(start) } });
    }
    return { status: "authorized" };
  } catch {
    return { status: "unavailable" };
  }
}
