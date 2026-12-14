import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { observabilityChatContext } from "@/lib/website/chat-resources";
import { sampleOrders, qualityGuide } from "@/lib/website/data-quality-guide";
import { articleExpertiseLinks } from "@/lib/website/expertise-links";
import { languageAlternates, localizedPath, QUALITY_GUIDE } from "@/lib/website/locales";

const trGuide = "/tr/insights/veri-kalitesi-araclari";

describe("Obserian reconciliation example", () => {
  it("keeps both files consistent with the six orders and three discrepancies in the presentation", () => {
    const csv = (file: string) => readFileSync(`public/examples/obserian/${file}.csv`, "utf8").trim().split(/\r?\n/);
    expect(csv("oracle-source")).toEqual(["order_id,status,value", ...sampleOrders.map(r => [r.id, r.status, r.value].join(","))]);
    expect(csv("postgresql-target")).toEqual(["order_id,status,value", ...sampleOrders.flatMap(r => r.target ? [[r.id, r.target.status, r.target.value].join(",")] : [])]);
    expect(sampleOrders).toHaveLength(6);
    expect(sampleOrders.filter(r => !r.target).map(r => r.id)).toEqual(["10533"]);
    expect(sampleOrders.filter(r => r.target && r.status !== r.target.status).map(r => r.id)).toEqual(["10517"]);
    expect(sampleOrders.filter(r => r.target && r.value !== r.target.value).map(r => r.id)).toEqual(["10497"]);
  });

  it("links to equivalent language versions without changing planning links", () => {
    expect(languageAlternates(trGuide)).toEqual({ en: QUALITY_GUIDE, "tr-TR": trGuide, "x-default": QUALITY_GUIDE });
    expect(localizedPath(QUALITY_GUIDE + "#monitoring", "tr")).toBe(trGuide + "#monitoring");
    expect(localizedPath(trGuide + "#monitoring", "en")).toBe(QUALITY_GUIDE + "#monitoring");
    expect(articleExpertiseLinks("observability").map(x => x.href)).toContain(QUALITY_GUIDE);
    expect(articleExpertiseLinks("finance").map(x => x.href)).toContain("/insights/guides");
    expect(articleExpertiseLinks("finance").map(x => x.href)).not.toContain(QUALITY_GUIDE);
  });

  it("recognizes Turkish inflections of the example on the guide and the product page", () => {
    for (const path of [trGuide, "/tr/products/obserian"]) {
      expect(observabilityChatContext("Obserian rehberinizdeki Oracle ve PostgreSQL örneğinde ne fark var?", path, "tr"))
        .toContain(qualityGuide.tr.finding);
    }
  });

  for (const locale of ["tr", "en"] as const) {
    it(`uses the published example and product links in ${locale} within the chat limit`, () => {
      const path = localizedPath(QUALITY_GUIDE, locale);
      const context = observabilityChatContext("10533?", path, locale);
      expect(context).toContain("ILLUSTRATIVE");
      expect(context).toContain(path);
      expect(context).toContain(qualityGuide[locale].finding);
      expect(context).toContain(localizedPath("/products/obserian", locale));
      expect(context.length).toBeLessThanOrEqual(1600);
      expect(observabilityChatContext("IBM Planning Analytics budget example", path, locale)).toBe("");
    });
  }
});
