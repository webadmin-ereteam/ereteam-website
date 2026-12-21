import assert from "node:assert/strict";
import Parser from "rss-parser";
import { guideRoutePairs } from "../lib/website/locales";
const base = process.argv[2] || "http://127.0.0.1:3210";
const checks: Array<{ path: string; status: number }> = [
  ...["/", "/tr", "/tr/services/financial-performance-intelligence", "/tr/services/data-cloud-ai", "/tr/products", "/tr/about/company", "/tr/contact", "/tr/contact?topic=careers", "/tr/products/obserian?topic=demo", "/tr/services/financial-performance-intelligence?q=tm1", "/tr/insights/articles?lang=tr", "/insights/articles?scope=full&q=budget", "/tr/insights/articles", "/tr/rehberler", "/services/financial-performance-intelligence", "/tr/rehberler/rolling-forecast", "/tr/basari-hikayeleri/bankacilik-butce-planlama", "/use-cases/integrated-budget-planning-forecasting-platform", "/insights/articles", "/insights/articles?page=2", "/insights/articles?topic=planning", "/insights/articles/insurance-financial-planning-and-actuarial-modeling", "/sitemap.xml", "/robots.txt", "/llms.txt"].map((path) => ({ path, status: 200 })),
  { path: "/api/cron/articles", status: 401 }, { path: "/seo-verification-unknown-address", status: 404 },
  ...["/insights", "/tr/insights", "/insights/guides", ...guideRoutePairs.filter(([path]) => path !== "/insights/guides").flatMap(([en, tr]) => [en, tr]), "/tr/use-cases/integrated-budget-planning-forecasting-platform"].map((path) => ({ path, status: 200 })),
];
async function checkSharingImage() {
  const path = "/opengraph-image";
  const res = await fetch(base + path, { redirect: "manual" });
  assert.equal(res.status, 200, path);
  assert.match(res.headers.get("content-type") || "", /^image\/png(?:;|$)/i, `${path}: content type`);

  // ImageResponse streams the body and can fail after sending 200 OK.
  const png = Buffer.from(await res.arrayBuffer());
  assert.equal(png.subarray(0, 16).toString("hex"), "89504e470d0a1a0a0000000d49484452", `${path}: PNG signature and IHDR`);
  assert.ok(png.includes("IDAT") && png.subarray(-12).toString("hex") === "0000000049454e44ae426082", `${path}: complete PNG data`);
  assert.equal(png.readUInt32BE(16), 1200, `${path}: width`);
  assert.equal(png.readUInt32BE(20), 630, `${path}: height`);
  return png.length;
}

async function main() {
  const sharingImageBytes = await checkSharingImage();
  for (const { path, status } of checks) {
    const res = await fetch(base + path); assert.equal(res.status, status, path); const html = await res.text();
    if (status === 200 && !/sitemap|robots|llms/.test(path)) {
      assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1, `${path}: one H1`);
      assert.match(html, /rel="canonical"/, `${path}: canonical`);
    }
    if (path.includes("?") && !path.includes("?page=")) {
      const robots = html.match(/name="robots" content="([^"]+)"/)?.[1];
      assert.equal(robots, path.includes("/insights/articles?") ? "noindex, follow" : "index, follow", path);
    }
    if (path.startsWith("/tr")) assert.match(html, /<html[^>]*lang="tr"/, `${path}: Turkish content language`);
    if (path === "/tr/services/financial-performance-intelligence") { assert.match(html, /hrefLang="en"|hreflang="en"/); assert.match(html, /https:\/\/www.ereteam.com\/services\/financial-performance-intelligence/); }
    if (path === "/insights/articles") assert.match(html, /Insurance Financial Planning and Actuarial Modeling/);
    if (["/services/financial-performance-intelligence", "/tr/services/financial-performance-intelligence"].includes(path)) {
      assert.doesNotMatch(html, /href="[^"\s]*integrated-budget-planning-forecasting-platform/);
      assert.match(html, /How are TM1 and IBM Planning Analytics related\?|TM1 ile IBM Planning Analytics arasındaki ilişki nedir\?/);
    }
    if (path.startsWith("/insights/guides/") || path.startsWith("/tr/rehberler/")) {
      const pair = guideRoutePairs.find(([en, tr]) => en === path || tr === path)!;
      assert.ok(html.includes(`https://www.ereteam.com${pair[0]}`));
      assert.ok(html.includes(`https://www.ereteam.com${pair[1]}`));
    }
  }
  const redirects = [
    ["/index", "/"],
    ["/solutions/planning-forecasting", "/services/financial-performance-intelligence"], ["/services/ibm-planning-analytics", "/services/financial-performance-intelligence"], ["/services/budget-planning", "/services/financial-performance-intelligence"], ["/tr/cozumler/butce-planlama", "/tr/services/financial-performance-intelligence"], ["/tr/cozumler/ibm-planning-analytics", "/tr/services/financial-performance-intelligence"], ["/contact-us", "/contact"],
    ["/data-quality-turnaround", "/insights/articles/how-to-deliver-a-data-quality-turnaround"],
    ["/insights/articles/ibm-planning-analytics-versus-anaplan-compared", "/insights/articles/ibm-planning-analytics-vs-anaplan-compared"],
  ];
  for (const [from, to] of redirects) { const res = await fetch(base + from, { redirect: "manual" }); assert.ok([301, 308].includes(res.status), `${from}: permanent redirect`); assert.ok(res.headers.get("location")?.endsWith(to), `${from}: target`); }
  const detailPaths = ["/services/data-cloud-ai", "/services/financial-performance-intelligence", "/services/marketing-intelligence", "/products/obserian", "/products/pharmeta", "/products/maturytics"];
  for (const path of detailPaths) for (const prefix of ["", "/tr"]) {
    const html = await (await fetch(base + prefix + path)).text();
    assert.ok(html.includes(`"@type":"${path.startsWith("/products") ? "SoftwareApplication" : "Service"}"`), `${prefix}${path}: detail schema`);
    assert.ok(html.includes('"@type":"BreadcrumbList"'), `${prefix}${path}: breadcrumb schema`);
    if (prefix && path.startsWith("/products")) assert.match(html, /property="og:image" content="[^"]*product-/, `${prefix}${path}: product sharing image`);
  }
  const feed = await new Parser().parseString(await (await fetch(base + "/insights/feed.xml")).text());
  const sitemap = await (await fetch(base + "/sitemap.xml")).text();
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.equal(new Set(urls).size, urls.length, "No duplicate sitemap entries");
  assert.ok(urls.includes("https://www.ereteam.com/use-cases/integrated-budget-planning-forecasting-platform"));
  assert.ok(urls.includes("https://www.ereteam.com/tr/use-cases/integrated-budget-planning-forecasting-platform"));
  assert.ok(!urls.some((url) => url.includes("/tr/basari-hikayeleri/")), "Old duplicate summaries are not separately indexed");
  assert.ok(feed.items.length >= 94); assert.ok(feed.items.every((item) => item.link?.startsWith("https://www.ereteam.com/insights/articles/")));
  assert.equal(new Set(feed.items.map((item) => item.link)).size, feed.items.length);
  console.log(JSON.stringify({ checks: checks.length + redirects.length + 20, sharingImageBytes, sitemapUrls: urls.length, canonicalFeedArticles: feed.items.length, latest: feed.items[0]?.title }));
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
