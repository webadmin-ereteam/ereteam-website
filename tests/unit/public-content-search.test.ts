import descriptions from "@/content/website/case-descriptions.json";
import mapping from "@/content/website/case-solution-areas.json";
import { caseDescription } from "@/lib/seo";
import { describe, expect, it } from "vitest";
import { articleChatContext, articleMatchesTopic, articleSearchScore, matchesSearch, relevantArticles } from "@/lib/website/content-search";
import { normalizeArticles } from "@/lib/website/article-model";
import { latestContentDate, websiteRevision } from "@/lib/website/content-dates";
import { productContactPath, productInterest } from "@/lib/website/contact-intent";

const articles = normalizeArticles([
  { guid: "older", title: "Data Observability Benefits for Enterprise Control", pubDate: "2026-12-01", content: "Data observability supports data quality and lineage. ".repeat(200) },
  ...Array.from({ length: 6 }, (_, index) => ({ guid: `new-${index}`, title: `Budget Planning Guide ${index}`, pubDate: "2026-12-10", content: "Budget planning guidance." })),
]);

describe("public content discovery", () => {
  it("keeps bilingual case snippets unique and falls back to the CMS for new stories", () => {
    expect(Object.keys(descriptions).sort()).toEqual(Object.keys(mapping).sort());
    const snippets = Object.values(descriptions).flatMap(({ en, tr }) => [en, tr]);
    expect(new Set(snippets).size).toBe(snippets.length);
    expect(snippets.every(value => value.length > 40 && value.length <= 165)).toBe(true);
    expect(caseDescription("new-case", "tr", "Yeni proje")).toBe("Yeni proje");
  });
  it("finds an older article outside the four newest publications", () => {
    const question = "Do you have an article explaining data observability benefits for enterprise control?";
    expect(relevantArticles(articles, question, "/products/obserian")[0].slug).toBe("data-observability-benefits-for-enterprise-control");
    expect(articleChatContext(articles, question, "/products/obserian")).toContain("/insights/articles/data-observability-benefits-for-enterprise-control");
  });
  it("does not exclude any stories when there are no search terms", () => {
    for (const query of ["", "  ", "the and", "ve ile", "?!"]) {
      expect(matchesSearch("Planning", query)).toBe(true);
    }
    expect(matchesSearch("Planning", "quality")).toBe(false);
  });
  it("accepts Turkish topic queries for original English articles", () => {
    expect(matchesSearch(articles[0].title, "veri gözlemlenebilirliği")).toBe(true);
    expect(matchesSearch("Budget planning and forecast", "bütçe ve tahmin")).toBe(true);
    expect(articleMatchesTopic(articles[0], "observability")).toBe(true);
    expect(articleMatchesTopic(articles[1], "observability")).toBe(false);
    expect(articleSearchScore(articles[0], "veri gözlemlenebilirliği")).toBeGreaterThan(articleSearchScore(articles[1], "veri gözlemlenebilirliği"));
  });
  it("keeps retrieved excerpts bounded and prioritizes the current article", () => {
    expect(relevantArticles(articles, "budget planning", "/")).toHaveLength(3);
    const context = articleChatContext(articles, "data observability", "/");
    expect(context.length).toBeLessThan(1_500);
    expect(relevantArticles(articles, "budget planning", "/insights/articles/data-observability-benefits-for-enterprise-control")[0]).toBe(articles[0]);
    expect(articleChatContext([], "observability", "/")).toContain("unavailable");
  });
  it("only prefills known products and retains a safe contact destination", () => {
    expect(productContactPath("Maturytics")).toBe("/contact?product=maturytics");
    expect(productInterest("obserian")).toBe("Obserian (Data Governance)");
    expect(productInterest("unknown")).toBeUndefined();
    expect(productContactPath("https://example.com")).toBe("/contact");
  });
  it("uses content dates consistently across languages without request-time inflation", () => {
    expect(websiteRevision("/tr/products/obserian")).toEqual(websiteRevision("/products/obserian"));
    expect(latestContentDate("2026-12-01", undefined, "invalid", "2026-12-09")?.toISOString()).toBe("2026-12-09T00:00:00.000Z");
    expect(latestContentDate(undefined)).toBeUndefined();
  });
});

it("separates precise bilingual matches from optional full text", async () => {
  const { articleResults } = await import("@/lib/website/content-search");
  const rows = ["Veri Kalitesi Testi", "Finance", "Data Quality Tools", "Marketing"].map((title,i) => ({
    ...articles[0], title, excerpt: "", plainContent: i === 1 ? "See data quality here" : "Data and finance need reporting quality",
  }));
  expect(articleMatchesTopic(rows[0], "observability")).toBe(true);
  expect(articleResults(rows, "veri kalitesi", false)).toEqual([rows[0], rows[2]]);
  expect(articleResults(rows, "veri kalitesi", true)).toEqual([rows[0], rows[2], rows[1]]);
});
