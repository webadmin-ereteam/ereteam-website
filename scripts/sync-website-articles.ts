import { getSoroArticles } from "../lib/soro";
import { readArticleArchive } from "../lib/website/article-store";
async function main() {
  const published = await getSoroArticles();
  const stored = await readArticleArchive();
  if (!stored.length) throw new Error("No durable article archive records were found");
  console.log(JSON.stringify({ stored: stored.length, canonicalArticles: published.length, latest: published[0]?.publishedAt }));
  await (globalThis as unknown as { websiteArticlePool?: { end(): Promise<void> } }).websiteArticlePool?.end();
}
main().catch(() => { console.error("Article synchronization failed; check the archive configuration."); process.exitCode = 1; });
