import "server-only";
import { put } from "@vercel/blob";
import { z } from "zod";
import { privateBlobForUpdate } from "@/lib/private-blob";
import type { State } from "./types";

const path = "operations/v1/checks.json";
const stamp = z.string().datetime();
const schema = z.object({
  archive: z.object({ at: stamp, ok: z.boolean(), reason: z.enum(["database", "feed", "unknown"]).optional(), synced: stamp.optional() }).optional(),
  check: z.object({ at: stamp, spark: z.object({ generated: stamp, backup: z.boolean() }).optional(),
    timedOut: z.array(z.string().max(32)).max(8).optional(), providerBytes: z.number().int().nonnegative().optional(), chat: z.boolean(), feed: z.boolean(), article: z.boolean(), latest: stamp.optional() }).optional(),
});

async function current() {
  if (!process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL_ENV === "preview") throw new Error("Monitor store unavailable");
  const file = await privateBlobForUpdate(path, 4000);
  if (!file) return { data: {} as State, etag: undefined };
  if (file.blob.size > 4096) throw new Error("Invalid status");
  return { data: schema.parse(await new Response(file.stream).json()), etag: file.blob.etag };
}
export const readStatus = async () => (await current()).data;

export function mergeState(prev: State, patch: State): State {
  const next = { ...prev };
  if (patch.archive && (!prev.archive || patch.archive.at >= prev.archive.at)) {
    next.archive = { ...patch.archive, synced: patch.archive.ok ? patch.archive.at : prev.archive?.synced };
  }
  if (patch.check && (!prev.check || patch.check.at >= prev.check.at)) next.check = patch.check;
  return schema.parse(next);
}

export async function writeStatus(patch: State) {
  for (let i = 0; i < 3; i++) {
    const { data, etag } = await current();
    const next = mergeState(data, patch);
    try {
      await put(path, JSON.stringify(next), { access: "private", contentType: "application/json",
        addRandomSuffix: false, ...(etag ? {allowOverwrite: true, ifMatch: etag} : {allowOverwrite: false}),
        abortSignal: AbortSignal.timeout(4000) });
      return next;
    } catch {
      if (i === 2) throw new Error("Status could not be saved");
    }
  }
  throw new Error("Status could not be saved");
}
