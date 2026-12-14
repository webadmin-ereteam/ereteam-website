import assert from "node:assert/strict";
import guides from "../content/website/buyer-guides.json";
import { localizedPath } from "../lib/website/locales";

const base = process.argv[2] || "http://127.0.0.1:3210";
let checked = 0;
async function page(path: string) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  checked++;
  return response.text();
}

async function main() {
  for (const locale of ["en", "tr"] as const) {
    for (const topic of ["finance", "obserian"] as const) {
      const path = topic === "finance" ? "/services/financial-performance-intelligence" : "/products/obserian";
      const html = await page(localizedPath(path, locale));
      const guide = guides[topic][locale];
      assert.ok(html.includes(`id="${guide.id}"`), `${path}: visible decision guide`);
      assert.ok(html.includes(guide.title), `${path}: localized title`);
      assert.ok(html.includes(guide.questions[0].question), `${path}: visible buyer questions`);
      if (topic === "obserian" && locale === "tr") assert.doesNotMatch(html, /Integrate with databases, data warehouse/, "Translated source-connection step");
      for (const link of guide.links) assert.ok(html.includes(`href="${localizedPath(link.href, locale).replace(/&/g, "&amp;")}"`), `${path}: ${link.href}`);
      if (topic === "finance") {
        assert.doesNotMatch(html, /href="[^"]*integrated-budget-planning-forecasting-platform/, "Preserve removed service-to-budget-case link");
        const hero = html.match(/<section class="detail-hero[^>]*>([\s\S]*?)<\/section>/)?.[1] || "";
        assert.ok(hero.includes(locale === "tr" ? "Türkiye’de ve ABD’de" : "in Turkey and the United States"), "Visible planning markets");
        const description = guides.finance[locale].description;
        assert.ok(html.includes(`name="description" content="${description}"`), "Local planning metadata");
        const service = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
          .map(match => JSON.parse(match[1])).find(schema => schema["@type"] === "Service");
        assert.equal(service?.description, description);
        assert.deepEqual(service.areaServed, ["Türkiye", "United States"]);
        for (const id of ["10080", "9601"]) assert.ok(html.includes(`href="https://www.ibm.com/partnerplus/directory/company/${id}"`));
      }
    }
    for (const [slug, service] of [
      ["integrated-commercial-reporting-platform", "/services/financial-performance-intelligence"],
      ["commercial-analytics-market-intelligence-platform", "/services/data-cloud-ai"],
      ["subscriber-analytics-content-performance-platform", "/services/marketing-intelligence"],
    ]) {
      const html = await page(localizedPath(`/use-cases/${slug}`, locale));
      const aside = html.match(/<aside\b[\s\S]*?<\/aside>/)?.[0] || "";
      assert.ok(aside.includes(`href="${localizedPath(service, locale)}"`), `${slug}: reviewed expertise link`);
    }
    const collection = await page(localizedPath("/use-cases", locale));
    const schemas = [...collection.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
    const items = schemas.find((schema) => schema["@type"] === "CollectionPage")?.mainEntity.itemListElement;
    assert.equal(items?.length, 33, "Only public cases in ItemList");
    assert.ok(items.every((item: { url?: string }) => item.url?.startsWith(`https://www.ereteam.com${locale === "tr" ? "/tr" : ""}/use-cases/`)), "Localized detail links in structured data");
  }
  for (const [slug, destination] of [
    ["data-observability-benefits-for-enterprise-control", "/products/obserian#data-observability"],
    ["how-to-standardize-product-master-data-at-scale", "/products/pharmeta"],
    ["build-a-data-and-analytics-maturity-roadmap", "/products/maturytics"],
    ["telecom-customer-analytics-consulting-that-works", "/services/marketing-intelligence"],
    ["insurance-financial-planning-and-actuarial-modeling", "/services/financial-performance-intelligence#ibm-planning-analytics"],
  ]) {
    const html = await page(`/insights/articles/${slug}`);
    const aside = [...html.matchAll(/<aside\b[\s\S]*?<\/aside>/g)].find(([aside]) => aside.includes('aria-label="Article information"'))?.[0] || "";
    assert.ok(aside.includes(`href="${destination}"`), `${slug}: matching service/product`);
  }
  console.log(JSON.stringify({ checkedPages: checked, localizedBuyerGuides: 4, reviewedCaseLinks: 6, articleTopics: 5, publicStructuredCases: 33 }));
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
