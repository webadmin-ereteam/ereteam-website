import "server-only";
import Parser from "rss-parser";
import { publicArticles } from "@/lib/website/article-editorial";
import { articleRedirects } from "@/lib/website/planning";
import archive from "@/content/soro/archive.json";
import { mergeArticles, normalizeArticles, type FeedArticle, type WebsiteArticle } from "@/lib/website/article-model";
import { persistArticles, readArticleArchive } from "@/lib/website/article-store";

export const SORO_REVALIDATE_SECONDS = 60;
export const SORO_CACHE_TAG = "soro-articles";
export type SoroArticle = WebsiteArticle;
const parser = new Parser<Record<string, never>, Parser.Item & FeedArticle>({
  customFields: { item: [["content:encoded", "fullContent"], ["dc:creator", "creator"], ["media:content", "media"]] },
});
let inFlight: Promise<WebsiteArticle[]> | undefined;
async function readArticles() {
  let stored = archive as WebsiteArticle[];
  try { stored = mergeArticles(stored, await readArticleArchive()); }
  catch { console.warn("Website article archive read unavailable; using bundled archive."); }
  const url = new URL(process.env.SORO_RSS_URL || "https://app.trysoro.com/api/rss/0cfffdcd-4a36-41c8-a6d7-160ab20e98bf");
  // Bypass the upstream hourly CDN cache; canonical article URLs never include this key.
  url.searchParams.set("ereteam_refresh", String(Math.floor(Date.now() / 60_000)));
  try {
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000), headers: { Accept: "application/rss+xml, application/xml;q=0.9", "Cache-Control": "no-cache" } });
    if (!response.ok) throw new Error("Feed unavailable");
    const feed = await parser.parseString(await response.text());
    const incoming = normalizeArticles(feed.items, stored);
    const articles = mergeArticles(stored, incoming);
    try { await persistArticles(articles); }
    catch { console.warn("Website article archive write unavailable; serving current feed and bundled archive."); }
    return articles;
  } catch {
    console.warn("Soro feed unavailable; serving preserved website articles.");
    return stored;
  }
}
async function getArchivedArticles() {
  // Coalesce concurrent reads only. No persistent Next.js cache can freeze a daily feed.
  if (!inFlight) inFlight = readArticles().finally(() => { inFlight = undefined; });
  return inFlight;
}
export async function getSoroArticles() { return publicArticles(await getArchivedArticles()); }
export async function getSoroArticle(slug: string) { return (await getSoroArticles()).find((a) => a.slug === slug); }
export async function getArticleByAlias(path: string) {
  const all = await getArchivedArticles(); const found = all.find((a) => a.slug === path || a.aliases.includes(path));
  return found && (all.find((a) => a.slug === (articleRedirects[found.slug] || found.slug)) || found);
}
