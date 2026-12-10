import { getSoroArticles } from "@/lib/soro";
import { SITE_URL } from "@/lib/seo";
export const dynamic = "force-dynamic";
const escape = (value: string) => value.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
export async function GET() {
  const articles = await getSoroArticles();
  const items = articles.map((a) => { const url = `${SITE_URL}/insights/articles/${a.slug}`; return `<item><title>${escape(a.title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><description>${escape(a.excerpt)}</description><dc:language>${a.language || "en"}</dc:language>${a.publishedAt ? `<pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>` : ""}</item>`; }).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>Ereteam Articles</title><link>${SITE_URL}/insights/articles</link><description>Enterprise data and financial planning perspectives from Ereteam.</description>${items}</channel></rss>`, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "no-store" } });
}
