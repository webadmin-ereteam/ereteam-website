import "server-only";
import { fromArea, measured } from "@/lib/operations/traffic";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import Parser from "rss-parser";
import { unstable_cache } from "next/cache";
import { gzipSync, gunzipSync } from "node:zlib";
import { catalogBodyReader } from "@/lib/website/catalog-bodies";
import { publicArticles } from "@/lib/website/article-editorial";
import { articleRedirects } from "@/lib/website/planning";
import archive from "@/content/soro/archive.json";
import { mergeArticles, prepareArticles, reconcileArticles, type ArticleHeader, type FeedArticle, type WebsiteArticle } from "@/lib/website/article-model";
import { readArticleChanges, saveArticleChanges } from "@/lib/website/article-backup";
import { persistArticles, readArticleBodies, readArticleHeaders } from "@/lib/website/article-store";

export const SORO_REVALIDATE_SECONDS = 60;
export const SORO_CACHE_TAG = "soro-articles";
export type SoroArticle = WebsiteArticle;
const parser = new Parser<Record<string, never>, Parser.Item & FeedArticle>({
  customFields: { item: [["content:encoded", "fullContent"], ["dc:creator", "creator"], ["media:content", "media"]] },
});
const bundled = archive as WebsiteArticle[];
const seed = new Map(bundled.map(a => [a.id, a]));

function header(article: WebsiteArticle): ArticleHeader {
  const fields = { ...article, content: undefined, plainContent: undefined };
  // Postgres JSONB omits undefined fields and can reorder object keys.
  return JSON.parse(JSON.stringify({ ...fields, aliases: [...fields.aliases].sort() }));
}

const seedHeaders = bundled.map(header);
const indexWindow = 2 * 60 * 60_000;
type Feed = { digest?: string; items: ReturnType<typeof prepareArticles> };
let index: { headers: ArticleHeader[]; expires: number; digest?: string } | undefined;
// Edited and archive-only articles may be absent from the live RSS window.
const archivedBodies = new Map<string, WebsiteArticle>();
let retryAfter = 0;
let feedRetryAfter = 0;

async function readIndex() {
  return (await readArticleHeaders(seedHeaders)).map(a => ({ ...a, aliases: [...a.aliases].sort() }));
}

// Share public headers only for the exact RSS revision, deployment and two-hour window.
// A new worker cannot extend a previous worker's window. Never cache a read
// that still needs to persist a new or changed feed item.
async function sharedIndex(feed: Feed, bucket: number) {
  const deployment = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL;
  if (!feed.digest || !deployment || process.env.VERCEL_ENV !== "production") return readIndex();
  let local: ReturnType<typeof readIndex> | undefined;
  const shared = unstable_cache(async () => {
    local = readIndex();
    const headers = await local;
    const known = new Map(headers.map(h => [h.id, h]));
    if (reconcileArticles(feed.items, headers).some(a => !isDeepStrictEqual(known.get(a.id), header(a)))) {
      // Even a null result would be cached and prevent the next worker from
      // sharing the index after this request finishes saving the new article.
      throw new Error("Article index needs reconciliation");
    }
    return headers;
  }, ["soro-public-index-v1", deployment, feed.digest, String(bucket)], { revalidate: indexWindow / 1000 });
  try {
    return await shared();
  } catch {
    // Reuse the actual read if cache storage failed, including any DB failure.
  }
  return local ?? readIndex();
}

async function archiveIndex(sync: boolean, feed: Feed) {
  const now = Date.now();
  if (!sync && index && index.digest === feed.digest && now < index.expires) return index.headers;
  if (!sync && Date.now() < retryAfter) return undefined;
  try {
    const bucket = Math.floor(now / indexWindow);
    const headers = sync ? await readIndex() : await sharedIndex(feed, bucket);
    const expires = feed.digest ? (bucket + 1) * indexWindow : now + 300_000;
    index = { headers, expires, digest: feed.digest };
    retryAfter = 0;
    return headers;
  } catch {
    retryAfter = Date.now() + 60_000;
    console.warn("Website article archive read unavailable; using feed and bundled archive.");
  }
}

// A single, process-local transformation, never a substitute for fetching RSS.
// Soro changes the channel build time even when every story is byte-identical.
// Hash the original UTF-8 bytes, ignoring only that clock before the first item.
let prepared: { digest: string; items: ReturnType<typeof prepareArticles> } | undefined;

function feedDigest(bytes: Buffer) {
  const hash = createHash("sha256");
  const prefix = bytes.subarray(0, 2048).toString("latin1").split(/<item\b|<!\[CDATA\[/i, 1)[0];
  const clock = /<lastBuildDate>[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT<\/lastBuildDate>/.exec(prefix);
  if (!clock) return hash.update(bytes).digest("hex");
  return hash.update(bytes.subarray(0, clock.index)).update(bytes.subarray(clock.index + clock[0].length)).digest("hex");
}

// Cold workers can reuse only the pure transformation of these exact bytes.
// Neither the network read nor the archive-dependent catalog is cached here.
async function prepareFeed(bytes: Buffer, digest: string) {
  const parse = async () => prepareArticles((await parser.parseString(bytes.toString("utf8"))).items);
  const deployment = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL;
  if (!deployment) return parse();

  // The uncompressed JSON already exceeds 2 MB. Keep ample room for cache
  // metadata, and bypass storage if the feed grows beyond the size budget.
  let local: ReturnType<typeof parse> | undefined;
  const shared = unstable_cache(async () => {
    local = parse();
    const items = await local;
    if (!items.length) return null;
    const packed = gzipSync(JSON.stringify(items), { level: 1 }).toString("base64");
    return packed.length < 1_800_000 ? packed : null;
  }, ["soro-prepared-v1", deployment, digest], { revalidate: false });
  try {
    const packed = await shared();
    if (local) return local;
    if (packed) {
      const json = gunzipSync(Buffer.from(packed, "base64"), { maxOutputLength: 32 * 1024 * 1024 });
      return JSON.parse(json.toString("utf8")) as ReturnType<typeof prepareArticles>;
    }
  } catch {
    // A cache outage must never turn a working live feed into an archive fallback.
  }
  return local ?? parse();
}

async function fetchFeed(): Promise<Feed> {
  if (Date.now() < feedRetryAfter) throw new Error("Feed retry pending");
  const url = new URL(process.env.SORO_RSS_URL || "https://app.trysoro.com/api/rss/0cfffdcd-4a36-41c8-a6d7-160ab20e98bf");
  url.searchParams.set("ereteam_refresh", String(Math.floor(Date.now() / 60_000)));
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000), headers: { Accept: "application/rss+xml, application/xml;q=0.9", "Cache-Control": "no-cache" } });
  if (!response.ok) {
    const seconds = Number(response.headers.get("retry-after"));
    if (Number.isFinite(seconds) && seconds > 0) feedRetryAfter = Date.now() + seconds * 1000;
    throw new Error("Feed unavailable");
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  const digest = feedDigest(bytes);
  if (prepared?.digest === digest) return prepared;
  const items = await prepareFeed(bytes, digest);
  if (!items.length) return { items };
  return prepared = { digest, items };
}

async function loadCatalog(sync: boolean) {
  const feed = await fetchFeed().catch(() => ({ items: [] }));
  const { items } = feed;
  const [persisted, saved] = await Promise.all([
    archiveIndex(sync, feed), readArticleChanges(sync || !items.length),
  ]);
  const database = persisted ?? index?.headers ?? [];
  const known = new Map(database.map(a => [a.id, a]));
  const recovery = saved.filter(row => {
    const current = known.get(row.id);
    return !current || current.shareVersion === row.shareVersion ||
      (row.modifiedAt ?? "") > (current.modifiedAt ?? "");
  });
  const newer = recovery.filter(row => known.get(row.id)?.shareVersion !== row.shareVersion);
  const stored = mergeArticles(mergeArticles(seedHeaders, database), newer.map(header));
  const incoming = mergeArticles([], reconcileArticles(items, stored).filter(a => a.content && a.title));
  if (!incoming.length) console.warn("Soro feed unavailable; serving preserved website articles.");

  // A database outage must not abort the scheduled feed read. Preserve the
  // normalized source before editorial additions, including posts that later
  // disappear from the RSS window. Unchanged bundled bodies cost no writes.
  const backedUp = new Set(saved.map(row => row.id));
  const updates = incoming.filter(row => {
    const original = seed.get(row.id);
    // Older bundled records omit derived language and modification dates.
    // Neither those fields nor alias ordering warrants copying an entire body.
    return !original || backedUp.has(row.id) || original.shareVersion !== row.shareVersion ||
      original.author !== row.author || original.category !== row.category ||
      original.sourceUrl !== row.sourceUrl || row.aliases.some(alias => !original.aliases.includes(alias));
  });
  await saveArticleChanges(updates);
  if (sync && !persisted) throw new Error("Article archive read failed");
  if (sync && !incoming.length) throw new Error("Article feed unavailable");

  const current = mergeArticles(newer, incoming);
  const currentHeaders = current.map(header);
  const headers = mergeArticles(stored, currentHeaders);
  if (persisted && incoming.length) {
    const changes = current.filter((a, i) => !isDeepStrictEqual(known.get(a.id), currentHeaders[i]));
    if (sync) {
      // Seed only missing IDs on a new database. Never replace an archived edit with a bundled copy.
      const included = new Set([...known.keys(), ...current.map(a => a.id)]);
      changes.push(...bundled.filter(a => !included.has(a.id)));
    }
    if (changes.length) {
      try {
        await measured("list", persistArticles(changes));
        index = undefined; // read back immutable slugs and any concurrently added aliases
      } catch {
        if (sync) throw new Error("Article archive write failed");
        console.warn("Website article archive write unavailable; serving current feed.");
      }
    }
  }
  return {
    readBodies: catalogBodyReader(ids => measured("list", readArticleBodies(ids))),
    headers, feed: new Map([...recovery, ...incoming].map(a => [a.id, a])),
    unavailable: !incoming.length && !persisted, latestIncoming: incoming.find(a => !articleRedirects[a.slug]),
  };
}

let inFlight: ReturnType<typeof loadCatalog> | undefined;
function catalog() {
  return inFlight ??= loadCatalog(false).finally(() => { inFlight = undefined; });
}

// Prefer fresh articles, then the matching bundled version. Fetch only missing or edited bodies.
async function articlesFor(source: Awaited<ReturnType<typeof catalog>>, slug?: string) {
  const { headers, feed } = source;
  const selected = slug === undefined ? headers : headers.filter(a => a.slug === slug);
  const bodies = new Map<string, WebsiteArticle>();
  const missing = selected.filter(a => {
    if (feed.has(a.id) || seed.get(a.id)?.shareVersion === a.shareVersion) return false;
    const cached = archivedBodies.get(a.id);
    if (!cached || cached.shareVersion !== a.shareVersion) return true;
    bodies.set(a.id, { ...cached, ...a });
    return false;
  });
  if (missing.length && Date.now() >= retryAfter) {
    try {
      for (const a of await source.readBodies(missing.map(a => a.id))) {
        bodies.set(a.id, a);
        archivedBodies.set(a.id, a);
        if (archivedBodies.size > 256) archivedBodies.delete(archivedBodies.keys().next().value!);
      }
    } catch {
      console.warn("Website article body unavailable; using bundled text where available.");
    }
  }
  const result: WebsiteArticle[] = [];
  for (const meta of selected) {
    const article = feed.get(meta.id) ?? bodies.get(meta.id);
    const original = seed.get(meta.id);
    if (article) result.push({ ...article, ...meta });
    else if (original) result.push(original.shareVersion === meta.shareVersion ? { ...original, ...meta } : original);
  }
  return publicArticles(result);
}

export async function getSoroArticles() { return articlesFor(await catalog()); }

function findAlias(headers: ArticleHeader[], path: string) {
  const found = headers.find(a => a.slug === path || a.aliases.includes(path));
  return found && (headers.find(a => a.slug === articleRedirects[found.slug]) ?? found);
}

export function resolveSoroArticle(slug: string) {
  return fromArea("article", () => resolveDetail(slug));
}

async function resolveDetail(slug: string) {
  const source = await catalog();
  const article = (await articlesFor(source, slug))[0];
  const alias = article ? undefined : findAlias(source.headers, slug);
  return { article, alias, unavailable: source.unavailable || alias?.slug === slug };
}

export async function getSoroArticle(slug: string) { return (await resolveSoroArticle(slug)).article; }
export async function getArticleByAlias(path: string, fallback?: string) {
  const { headers } = await catalog();
  return findAlias(headers, path) ?? (fallback && fallback !== path ? findAlias(headers, fallback) : undefined);
}

export async function syncArticleArchive() {
  const { headers } = await fromArea("sync", () => loadCatalog(true));
  const published = headers.filter(a => !articleRedirects[a.slug]);
  return { articles: published.length, latest: published[0]?.publishedAt };
}

// The daily probe must distinguish an upstream outage from a healthy archive.
// Use the same stable slugs and editorial redirects as the public catalog.
export async function checkArticleSource() {
  const { latestIncoming: article } = await catalog();
  return article && { slug: article.slug, publishedAt: article.publishedAt };
}
