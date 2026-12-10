import assert from "node:assert/strict";
import Parser from "rss-parser";
const base = process.argv[2] || "http://127.0.0.1:3210";
const checks: Array<{ path: string; status: number }> = [
  ...["/", "/tr", "/tr/services/financial-performance-intelligence", "/tr/services/data-cloud-ai", "/tr/products", "/tr/about/company", "/tr/contact", "/tr/insights/articles", "/tr/rehberler", "/services/financial-performance-intelligence", "/tr/rehberler/rolling-forecast", "/tr/basari-hikayeleri/bankacilik-butce-planlama", "/use-cases/integrated-budget-planning-forecasting-platform", "/insights/articles", "/insights/articles?page=2", "/insights/articles?topic=planning", "/insights/articles/insurance-financial-planning-and-actuarial-modeling", "/sitemap.xml", "/robots.txt", "/llms.txt"].map((path) => ({ path, status: 200 })),
  { path: "/api/cron/articles", status: 401 }, { path: "/seo-verification-unknown-address", status: 404 },
];
async function main() {
  for (const { path, status } of checks) {
    const res = await fetch(base + path); assert.equal(res.status, status, path); const html = await res.text();
    if (status === 200 && !/sitemap|robots|llms/.test(path)) {
      assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1, `${path}: one H1`);
      assert.match(html, /rel="canonical"/, `${path}: canonical`);
    }
    if (path.startsWith("/tr")) assert.match(html, /<html[^>]*lang="tr"/, `${path}: Turkish content language`);
    if (path === "/tr/services/financial-performance-intelligence") { assert.match(html, /hrefLang="en"|hreflang="en"/); assert.match(html, /https:\/\/www.ereteam.com\/services\/financial-performance-intelligence/); }
    if (path === "/insights/articles") assert.match(html, /Insurance Financial Planning and Actuarial Modeling/);
  }
  const redirects = [
    ["/solutions/planning-forecasting", "/services/financial-performance-intelligence"], ["/services/ibm-planning-analytics", "/services/financial-performance-intelligence"], ["/services/budget-planning", "/services/financial-performance-intelligence"], ["/tr/cozumler/butce-planlama", "/tr/services/financial-performance-intelligence"], ["/tr/cozumler/ibm-planning-analytics", "/tr/services/financial-performance-intelligence"], ["/contact-us", "/contact"],
    ["/data-quality-turnaround", "/insights/articles/how-to-deliver-a-data-quality-turnaround"],
    ["/insights/articles/ibm-planning-analytics-versus-anaplan-compared", "/insights/articles/ibm-planning-analytics-vs-anaplan-compared"],
  ];
  for (const [from, to] of redirects) { const res = await fetch(base + from, { redirect: "manual" }); assert.ok([301, 308].includes(res.status), `${from}: permanent redirect`); assert.ok(res.headers.get("location")?.endsWith(to), `${from}: target`); }
  const feed = await new Parser().parseString(await (await fetch(base + "/insights/feed.xml")).text());
  assert.ok(feed.items.length >= 94); assert.ok(feed.items.every((item) => item.link?.startsWith("https://www.ereteam.com/insights/articles/")));
  assert.equal(new Set(feed.items.map((item) => item.link)).size, feed.items.length);
  console.log(JSON.stringify({ checks: checks.length + redirects.length + 3, canonicalFeedArticles: feed.items.length, latest: feed.items[0]?.title }));
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
