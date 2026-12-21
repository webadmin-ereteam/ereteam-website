import { describe, expect, it, vi } from "vitest";
import { normalizeArticles, mergeArticles, sourceAlias, detectArticleLanguage } from "@/lib/website/article-model";
import { articleTopic } from "@/lib/website/expertise-links";
import { publicArticles } from "@/lib/website/article-editorial";
const item = { guid: "first", title: "Planning model", link: "https://ereteam.com/planning-model", pubDate: "Thu, 10 Dec 2026 01:20:39 GMT", content: '<img src="https://example.com/image.png" alt="finance team working on data"><p>A planning model connects assumptions with business decisions and gives finance a common view of the forecast across departments.</p>' };
describe("public website article durability and URLs", () => {
  it("preserves identity, slug and old aliases when an upstream title or link changes", () => {
    const first = normalizeArticles([item]);
    const next = normalizeArticles([{ ...item, title: "A new title", link: "https://ereteam.com/new-address" }], first);
    expect(next[0].slug).toBe(first[0].slug);
    expect(next[0].id).toBe(first[0].id);
    expect(next[0].aliases).toEqual(expect.arrayContaining(["planning-model", "new-address", "a-new-title"]));
  });
  it("keeps modification dates stable until the published content changes", () => {
    const first = normalizeArticles([item]);
    expect(first[0].modifiedAt).toBe(first[0].publishedAt);
    const unchanged = normalizeArticles([item], first);
    expect(unchanged[0].modifiedAt).toBe(first[0].modifiedAt);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-11T09:00:00Z"));
    try {
      const changed = normalizeArticles([{ ...item, content: "Updated planning guidance and examples." }], first);
      expect(changed[0].modifiedAt).toBe("2026-12-11T09:00:00.000Z");
      expect(changed[0].publishedAt).toBe(first[0].publishedAt);
      expect(normalizeArticles([{ ...item, content: "Updated planning guidance and examples." }], changed)[0].modifiedAt).toBe(changed[0].modifiedAt);
    } finally { vi.useRealTimers(); }
  });
  it("keeps old articles when a later feed is shorter", () => {
    const first = normalizeArticles([item]);
    const second = normalizeArticles([{ ...item, guid: "second", title: "A different model", link: "https://ereteam.com/different" }], first);
    expect(mergeArticles(first, second).map((a) => a.slug)).toEqual(expect.arrayContaining(["planning-model", "a-different-model"]));
  });
  it("recognizes Turkish source articles and transliterates Turkish URLs", () => {
    const text = "Bir bütçe planlama modeli ile finansal tahmin ve senaryo için ortak bir yapı kurulur.";
    expect(detectArticleLanguage(text)).toBe("tr");
    expect(normalizeArticles([{ guid: "tr", title: "Nakit akışı planlama", content: text }])[0].slug).toBe("nakit-akisi-planlama");
    expect(detectArticleLanguage("IBM Planning Analytics supports financial planning in Türkiye.")).toBe("en");
  });
  it("uses stable unique suffixes for colliding titles", () => {
    const all = normalizeArticles([item, { ...item, guid: "second", link: "https://ereteam.com/second" }]);
    expect(new Set(all.map((a) => a.slug)).size).toBe(2);
    expect(normalizeArticles([{ ...item, guid: "second", link: "https://ereteam.com/second" }, item], all).map((a) => a.slug)).toEqual([all[1].slug, all[0].slug]);
  });
  it("uses meaningful text rather than an RSS image caption for the excerpt", () => {
    expect(normalizeArticles([{ ...item, contentSnippet: "finance team working on data" }])[0].excerpt).toContain("A planning model connects");
  });
  it("sanitizes scripts and prevents foreign sources becoming first-party redirects", () => {
    const article = normalizeArticles([{ ...item, content: '<script>alert(1)</script><h1>Plan</h1><a href="javascript:alert(1)">click</a>' }])[0];
    expect(article.content).not.toContain("script"); expect(article.content).toContain("<h2>");
    expect(sourceAlias("https://evil.example/planning-model")).toBeUndefined();
    expect(sourceAlias("https://ereteam.com.evil.example/planning-model")).toBeUndefined();
  });
  it("keeps the budgeting supplement exactly once when Soro revises the title or body", () => {
    const title = "How to Reduce Budgeting Cycle Time in Complex Enterprises";
    expect(articleTopic(title)).toBe("finance");
    const initial = normalizeArticles([{ ...item, title }]);
    const revised = normalizeArticles([{ ...item, title: "A shorter cycle", content: "<p>Updated upstream text</p>" }], initial);
    for (const rows of [initial, revised]) {
      const [visible] = publicArticles(rows);
      expect(visible.content).toContain(rows[0].content);
      expect(visible.content.match(/Measure the work behind the calendar/g)).toHaveLength(1);
      expect(visible.content).toContain("#budget-planning");
      expect(rows[0].content).not.toContain("Measure the work behind the calendar");
    }
  });
  it("consolidates overlapping public URLs while retaining stored originals", () => {
    const all = normalizeArticles([{ ...item, title: "IBM Planning Analytics versus Anaplan Compared" }, { ...item, guid: "other", title: "IBM Planning Analytics vs Anaplan Compared", link: "https://ereteam.com/other" }]);
    const visible = publicArticles(all); expect(visible).toHaveLength(1); expect(all).toHaveLength(2);
    expect(visible[0].content).toContain('/services/financial-performance-intelligence#ibm-planning-analytics');
  });
});
describe("article synchronization authorization", () => {
  it("rejects missing or malformed cron credentials without touching content", async () => {
    vi.stubEnv("CRON_SECRET", "secret");
    const { GET } = await import("@/app/api/cron/articles/route");
    expect((await GET(new Request("http://localhost/api/cron/articles"))).status).toBe(401);
    expect((await GET(new Request("http://localhost/api/cron/articles", { headers: { authorization: "Bearer üüüüüü" } }))).status).toBe(401);
    vi.unstubAllEnvs();
  });
});
