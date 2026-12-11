import assert from "node:assert/strict";
import examples from "../content/website/planning-examples.json";
import { localizedPath } from "../lib/website/locales";

const base = process.argv[2] || "http://127.0.0.1:3210";
async function main() {
  const sitemap = await (await fetch(base + "/sitemap.xml")).text();
  let checked = 0;
  for (const [path, versions] of Object.entries(examples)) {
    for (const locale of ["en", "tr"] as const) {
      const route = localizedPath(path, locale);
      const response = await fetch(base + route);
      assert.equal(response.status, 200, route);
      const html = await response.text();
      const example = versions[locale];
      assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1, `${route}: one H1`);
      assert.ok(html.includes('id="worked-example"'), `${route}: worked example`);
      assert.ok(html.includes('href="#worked-example"'), `${route}: example navigation`);
      assert.ok(html.includes(example.title), `${route}: localized example title`);
      assert.ok(html.includes(example.note), `${route}: illustrative boundary`);
      assert.ok(html.includes('tabindex="0"'), `${route}: keyboard-scrollable table`);
      assert.ok(html.includes(`href="https://www.ereteam.com${route}"`), `${route}: self canonical`);
      const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
      const article = schemas.find((schema) => schema["@type"] === "Article");
      assert.equal(article?.datePublished, "2026-12-10", `${route}: original publication`);
      assert.equal(article?.dateModified, "2026-12-11", `${route}: real update date`);
      const entry = [...sitemap.matchAll(/<url>[\s\S]*?<\/url>/g)].find(([entry]) => entry.includes(`<loc>https://www.ereteam.com${route}</loc>`))?.[0] || "";
      assert.ok(entry.includes("<lastmod>2026-12-11"), `${route}: updated sitemap date`);
      checked++;
    }
  }
  console.log(JSON.stringify({ checkedGuides: checked, originalPublicationPreserved: true, updatedDate: "2026-12-11", illustrativeExamples: true }));
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
