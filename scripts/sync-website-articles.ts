import { syncArticleArchive } from "../lib/soro";
import { readArticleHeaders } from "../lib/website/article-store";
async function main() {
  const published = await syncArticleArchive();
  const stored = await readArticleHeaders();
  if (!stored.length) throw new Error("No durable article archive records were found");
  console.log(JSON.stringify({ stored: stored.length, canonicalArticles: published.articles, latest: published.latest }));
  await (globalThis as unknown as { websiteArticlePool?: { end(): Promise<void> } }).websiteArticlePool?.end();
}
main().catch(() => { console.error("Article synchronization failed; check the archive configuration."); process.exitCode = 1; });
