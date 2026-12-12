import "server-only";
import { isDeepStrictEqual } from "node:util";
import Parser from "rss-parser";
import { publicArticles } from "@/lib/website/article-editorial";
import { articleRedirects } from "@/lib/website/planning";
import archive from "@/content/soro/archive.json";
import { mergeArticles, normalizeArticles, type ArticleHeader, type FeedArticle, type WebsiteArticle } from "@/lib/website/article-model";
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
let index: { headers: ArticleHeader[]; expires: number } | undefined;
// Edited and archive-only articles may be absent from the live RSS window.
const archivedBodies = new Map<string, WebsiteArticle>();
let retryAfter = 0;
let feedRetryAfter = 0;

// Only the persisted index is reusable. Always check the live feed for today's posts.
async function archiveIndex(sync: boolean) {
  if (!sync && index && Date.now() < index.expires) return index.headers;
  if (!sync && Date.now() < retryAfter) return undefined;
  try {
    const headers = (await readArticleHeaders()).map(a => ({ ...a, aliases: [...a.aliases].sort() }));
    index = { headers, expires: Date.now() + 300_000 };
    retryAfter = 0;
    return headers;
  } catch {
    if (sync) throw new Error("Article archive read failed");
    retryAfter = Date.now() + 60_000;
    console.warn("Website article archive read unavailable; using feed and bundled archive.");
  }
}

async function fetchFeed(stored: ArticleHeader[]) {
  if (Date.now() < feedRetryAfter) throw new Error("Feed retry pending");
  const url = new URL(process.env.SORO_RSS_URL || "https://app.trysoro.com/api/rss/0cfffdcd-4a36-41c8-a6d7-160ab20e98bf");
  url.searchParams.set("ereteam_refresh", String(Math.floor(Date.now() / 60_000)));
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000), headers: { Accept: "application/rss+xml, application/xml;q=0.9", "Cache-Control": "no-cache" } });
  if (!response.ok) {
    const seconds = Number(response.headers.get("retry-after"));
    if (Number.isFinite(seconds) && seconds > 0) feedRetryAfter = Date.now() + seconds * 1000;
    throw new Error("Feed unavailable");
  }
  const feed = await parser.parseString(await response.text());
  const articles = normalizeArticles(feed.items, stored);
  if (!articles.length) throw new Error("Empty feed");
  return mergeArticles([], articles);
}

async function loadCatalog(sync: boolean) {
  const persisted = await archiveIndex(sync);
  const stored = mergeArticles(seedHeaders, persisted ?? index?.headers ?? []);
  const incoming = await fetchFeed(stored).catch(() => {
    if (sync) throw new Error("Article feed unavailable");
    console.warn("Soro feed unavailable; serving preserved website articles.");
    return [];
  });
  const incomingHeaders = incoming.map(header);
  const headers = mergeArticles(stored, incomingHeaders);
  if (persisted && incoming.length) {
    const previous = new Map(persisted.map(a => [a.id, a]));
    const changes = incoming.filter((a, i) => !isDeepStrictEqual(previous.get(a.id), incomingHeaders[i]));
    if (sync) {
      // Seed only missing IDs on a new database. Never replace an archived edit with a bundled copy.
      const known = new Set([...previous.keys(), ...incoming.map(a => a.id)]);
      changes.push(...bundled.filter(a => !known.has(a.id)));
    }
    if (changes.length) {
      try {
        await persistArticles(changes);
        index = undefined; // read back immutable slugs and any concurrently added aliases
      } catch {
        if (sync) throw new Error("Article archive write failed");
        console.warn("Website article archive write unavailable; serving current feed.");
      }
    }
  }
  return { headers, feed: new Map(incoming.map(a => [a.id, a])) };
}

let inFlight: ReturnType<typeof loadCatalog> | undefined;
function catalog() {
  return inFlight ??= loadCatalog(false).finally(() => { inFlight = undefined; });
}

// Prefer fresh articles, then the matching bundled version. Fetch only missing or edited bodies.
async function articlesFor(slug?: string) {
  const { headers, feed } = await catalog();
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
      for (const a of await readArticleBodies(missing.map(a => a.id))) {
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
    if (article) result.push(article);
    else if (original) result.push(original.shareVersion === meta.shareVersion ? { ...original, ...meta } : original);
  }
  return publicArticles(result);
}

export async function getSoroArticles() { return articlesFor(); }
export async function getSoroArticle(slug: string) { return (await articlesFor(slug))[0]; }
export async function getArticleByAlias(path: string) {
  const { headers } = await catalog();
  const found = headers.find(a => a.slug === path || a.aliases.includes(path));
  return found && (headers.find(a => a.slug === articleRedirects[found.slug]) ?? found);
}

export async function syncArticleArchive() {
  const { headers } = await loadCatalog(true);
  const published = headers.filter(a => !articleRedirects[a.slug]);
  return { articles: published.length, latest: published[0]?.publishedAt };
}
