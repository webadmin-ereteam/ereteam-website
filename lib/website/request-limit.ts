import "server-only";
import { createHmac } from "node:crypto";
import { put } from "@vercel/blob";
import { privateBlobForUpdate } from "@/lib/private-blob";
import { getClientIp, rateLimit, type RateLimitResult } from "@/lib/rateLimit";

const policies = { chat: [20, 600_000], lead: [5, 3600_000] } as const;
type Action = keyof typeof policies;
type Window = { start: number; counts: Record<string, number> };

// A shared fixed-window fallback for the two public actions only. Keep a
// bounded number of files, never raw addresses, form data or conversation text.
export async function websiteLimit(request: Request, action: Action): Promise<RateLimitResult> {
  const [limit, duration] = policies[action];
  const key = `${action}:${getClientIp(request)}`;
  const primary = await rateLimit(key, limit, duration);
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!primary.unavailable || !secret || !process.env.BLOB_READ_WRITE_TOKEN) return primary;

  const now = Date.now();
  const start = now - now % duration;
  const retryAfterSeconds = Math.ceil((start + duration - now) / 1000);
  const hash = createHmac("sha256", secret).update(`public-limit/v1/${start}/${key}`).digest("hex");
  const path = `website/limits/v1/${action}-${hash[0]}.json`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const file = await privateBlobForUpdate(path, 3000);
      if (file && (file.statusCode !== 200 || !file.blob.etag || file.blob.size > 128_000)) return primary;
      const previous: Window = file ? await new Response(file.stream).json() : { start, counts: {} };
      if (!Number.isSafeInteger(previous.start) || previous.start > start) return primary;
      const counts = previous.start === start ? previous.counts : {};
      if (!counts || typeof counts !== "object" || Array.isArray(counts)) return primary;
      const count = counts[hash] ?? 0;
      if (!Number.isSafeInteger(count) || count < 0) return primary;
      if (count >= limit) return { allowed: false, retryAfterSeconds };
      counts[hash] = count + 1;
      await put(path, JSON.stringify({ start, counts }), {
        access: "private", addRandomSuffix: false, contentType: "application/json",
        ...(file ? { allowOverwrite: true, ifMatch: file.blob.etag } : { allowOverwrite: false }),
        abortSignal: AbortSignal.timeout(3000),
      });
      return { allowed: true, retryAfterSeconds: 0 };
    } catch {
      // Re-read a competing writer's counter. Never grant unmetered access.
    }
  }
  return primary;
}
