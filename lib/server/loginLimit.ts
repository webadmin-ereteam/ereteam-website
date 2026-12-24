import "server-only";

import { consumeRateLimitBucket } from "@/lib/rateLimit";
import type { Audience } from "./cookies";
import { prisma } from "./db";

export const loginLimit = 6;
export const loginWindowMs = 10 * 60_000;

export type LoginResult<T> =
  | { status: "authorized"; value: T }
  | { status: "invalid" | "unavailable" }
  | { status: "locked"; retryAfterMinutes: number };

// Reserve before checking credentials. Parallel attempts share the same
// atomic limit. A missing counter must never become unlimited access.
export async function verifyDatabaseLogin<T>(
  audience: Audience,
  verify: () => Promise<T | null>,
): Promise<LoginResult<T>> {
  const key = "login-failures:" + audience;
  const windowStart = new Date(Math.floor(Date.now() / loginWindowMs) * loginWindowMs);
  try {
    const attempt = await consumeRateLimitBucket(prisma, key, loginLimit, loginWindowMs);
    if (attempt.unavailable) return { status: "unavailable" };
    if (!attempt.allowed) {
      return { status: "locked", retryAfterMinutes: Math.max(1, Math.ceil(attempt.retryAfterSeconds / 60)) };
    }
    const value = await verify();
    if (value === null) return { status: "invalid" };
    await prisma.rateLimitBucket.deleteMany({ where: { key, windowStart } });
    return { status: "authorized", value };
  } catch {
    return { status: "unavailable" };
  }
}
