import "server-only";
import { gzipSync, gunzipSync } from "node:zlib";
import { put } from "@vercel/blob";
import { z } from "zod";
import { privateBlobForUpdate } from "@/lib/private-blob";
import { mergeArticles, type WebsiteArticle } from "./article-model";

// One private file for publications and revisions beyond the bundled archive.
// Never rewrite the complete PostgreSQL catalog when the RSS window moves.
const path = "website/articles/v1/changes.json.gz";
const maxBytes = 8 * 1024 * 1024;
const schema = z.array(z.object({
  id: z.string().min(1), slug: z.string().min(1), title: z.string().min(1),
  content: z.string().min(1), plainContent: z.string(), excerpt: z.string(),
  shareVersion: z.string().min(1), aliases: z.array(z.string()),
  language: z.enum(["en", "tr"]).optional(), publishedAt: z.string().optional(),
  modifiedAt: z.string().optional(), author: z.string().optional(), category: z.string().optional(),
  image: z.string().optional(), sourceUrl: z.string().optional(),
}));

const enabled = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN) && process.env.VERCEL_ENV !== "preview";
type Copy = { rows: WebsiteArticle[]; etag?: string; readAt: number };
let cached: Copy | undefined;
let pending: WebsiteArticle[] = [];

async function readCopy(): Promise<Copy> {
  const file = await privateBlobForUpdate(path, 4000);
  if (!file) return { rows: [], readAt: Date.now() };
  if (file.blob.size > maxBytes) throw new Error("Article backup exceeds size limit");
  const bytes = Buffer.from(await new Response(file.stream).arrayBuffer());
  const json = gunzipSync(bytes, { maxOutputLength: 48 * 1024 * 1024 });
  return { rows: schema.parse(JSON.parse(json.toString("utf8"))), etag: file.blob.etag, readAt: Date.now() };
}

// Preserve the first URL and don't let a delayed writer replace a newer edit.
function combine(rows: WebsiteArticle[], additions: WebsiteArticle[]) {
  const existing = new Map(rows.map(a => [a.id, a]));
  const changes: WebsiteArticle[] = [];
  for (const row of additions) {
    const prior = existing.get(row.id);
    if (!prior) { changes.push(row); continue; }
    if ((prior.modifiedAt ?? "") > (row.modifiedAt ?? "")) continue;
    const aliases = [...new Set([...prior.aliases, ...row.aliases, row.slug])];
    if (prior.shareVersion === row.shareVersion && aliases.length === prior.aliases.length &&
        prior.category === row.category && prior.author === row.author && prior.sourceUrl === row.sourceUrl) continue;
    changes.push({ ...row, slug: prior.slug, aliases });
  }
  return changes.length ? mergeArticles(rows, changes) : rows;
}

export async function readArticleChanges(force = false) {
  if (enabled() && (force || !cached || Date.now() - cached.readAt >= 60_000)) {
    try {
      cached = await readCopy();
    } catch {
      console.warn("Article backup read unavailable; keeping the last local copy.");
    }
  }
  return combine(cached?.rows ?? [], pending);
}

export async function saveArticleChanges(articles: WebsiteArticle[]) {
  const additions = combine(pending, articles);
  if (!additions.length) return;
  if (!enabled()) {
    pending = additions;
    return;
  }
  if (cached && combine(cached.rows, additions) === cached.rows) {
    pending = [];
    return;
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      // The cron or another server may have uploaded this exact update
      // since our last cached read. Check before attempting a conditional PUT.
      const before = await readCopy();
      const rows = combine(before.rows, additions);
      if (rows !== before.rows) {
        const bytes = gzipSync(JSON.stringify(rows));
        if (bytes.length > maxBytes) throw new Error("Article backup exceeds size limit");
        const written = await put(path, bytes, {
          access: "private", contentType: "application/gzip", addRandomSuffix: false,
          ...(before.etag ? { ifMatch: before.etag, allowOverwrite: true } : { allowOverwrite: false }),
          abortSignal: AbortSignal.timeout(5000),
        });
        cached = { rows, etag: written.etag, readAt: Date.now() };
      } else cached = before;
      pending = [];
      return;
    } catch {
      // A competing instance can publish between the metadata read and write.
      // Re-read and merge before retrying. Never issue an unconditional overwrite.
    }
  }
  pending = combine(pending, articles);
  console.warn("Article backup write unavailable; retaining updates for retry.");
}
