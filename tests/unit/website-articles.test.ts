import { describe, expect, it, vi } from "vitest";
import { normalizeArticles, mergeArticles, sourceAlias, detectArticleLanguage } from "@/lib/website/article-model";
import { articleMatchesTopic, articleSearchScore } from "@/lib/website/content-search";
import { articleTopic } from "@/lib/website/expertise-links";
import { publicArticles } from "@/lib/website/article-editorial";
import { turkishArticleCopy } from "@/lib/website/turkish-article-copy";
const item = { guid: "first", title: "Planning model", link: "https://ereteam.com/planning-model", pubDate: "Thu, 10 Dec 2026 01:20:39 GMT", content: '<img src="https://example.com/image.png" alt="finance team working on data"><p>A planning model connects assumptions with business decisions and gives finance a common view of the forecast across departments.</p>' };
describe("public website article durability and URLs", () => {
  it("reuses only identical public wording and keeps fresh attribution, dates, images and links", () => {
    const title = "MDM Software Ne Zaman İş Değeri Yaratır?";
    const content = "<p>MDM software ile bir örnek ve bir planlama modeli için veri.</p>";
    const [source] = normalizeArticles([{ ...item, title, content }]);
    const [first] = publicArticles([source]);
    const update = { author: "New author", aliases: ["new-link"], modifiedAt: "2027-02-01T00:00:00.000Z", image: "https://example.com/new.jpg" };
    const [next] = publicArticles([{ ...source, ...update }]);
    expect(next).toMatchObject({ ...update, title: first.title, content: first.content });
    expect(next.shareVersion).not.toBe(first.shareVersion);
    const [edited] = publicArticles([{ ...source, content: content + "<p>Yeni içerik.</p>" }]);
    expect(edited.plainContent).toContain("Yeni içerik.");
    expect(publicArticles([{ ...source, language: "en" }])[0].content).toBe(content);
  });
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
  it("localizes reviewed Turkish headings without changing paragraphs, URLs or source records", () => {
    const title = "AI Data Quality Validation Nasıl Uygulanır?";
    const heading = "AI Data Quality Validation Hangi Sorunu Çözer?";
    const content = `<h2>${heading}</h2><p>${heading} Bu bir örnek ve bir test için bir açıklamadır.</p>`;
    const [source] = normalizeArticles([{ ...item, title, content }]);
    const [visible] = publicArticles([source]);
    expect(visible.title).toBe("Yapay Zekâ ile Veri Kalitesi Nasıl Doğrulanır?");
    expect(articleTopic(visible.title)).toBe("observability");
    expect(visible.content).toContain("<h2>Yapay Zekâ Destekli Veri Kalitesi Doğrulaması Hangi Sorunu Çözer?</h2>");
    expect(visible.content).toContain(`<p>${heading}`);
    expect(visible).toMatchObject({ slug: source.slug, publishedAt: source.publishedAt, aliases: source.aliases });
    expect(visible.shareVersion).not.toBe(source.shareVersion);
    expect(source).toMatchObject({ title, content });
    const revised = { ...source, title: "Veri kalitesi", modifiedAt: "2026-12-24T00:00:00.000Z" };
    expect(publicArticles([revised])[0]).toMatchObject({ title: revised.title, modifiedAt: revised.modifiedAt });
    const english = { ...source, language: "en" as const };
    expect(publicArticles([english])[0]).toEqual(english);
  });
  it.each([
    ["Financial Data Reconciliation Automation Nasıl Kurulur?", "Financial data reconciliation automation", "Finansal Veri Mutabakatı Nasıl Otomatikleştirilir?", "observability"],
    ["Best Data Lineage Tools İçin Seçim Kriterleri", "Best data lineage tools", "Veri Soy Ağacı Araçları Nasıl Seçilir?", "observability"],
    ["Golden Record Nedir? Kurumsal Veri Rehberi", "Golden record", "Altın Kayıt Nedir? Kurumsal Veri Rehberi", "master-data"],
    ["Pharmaceutical Product Mapping Guide Nasıl Kurulur?", "pharmaceutical product mapping guide", "İlaç Sektöründe Ürün Verileri Nasıl Eşleştirilir?", "data-ai"],
    ["Best AI Governance Frameworks Nasıl Seçilir?", "Best AI governance frameworks", "Yapay Zekâ Yönetişim Çerçevesi Nasıl Seçilir?", "data-ai"],
  ])("keeps Turkish edits on repeated syncs of %s", (title, term, localized, topic) => {
    const link = '<a href="https://ereteam.com/data-lineage" title="' + term + '">Kaynak</a>';
    const content = '<p>Bir kurum için veri ve bir örnek ile ilgili açıklama. <strong>' + term + '</strong></p><h2>' + term + '</h2>' + link;
    const row = { ...item, title, content };
    const first = normalizeArticles([row]);
    const [visible] = publicArticles(first);
    expect(visible.title).toBe(localized);
    expect(articleTopic(visible.title)).toBe(topic);
    expect(visible.plainContent).not.toContain(term);
    expect(visible.excerpt).not.toContain(term);
    expect(visible.content).toContain('title="' + term + '"');
    expect(visible.shareVersion).not.toBe(first[0].shareVersion);
    expect(first[0].content).toContain('<strong>' + term + '</strong>');
    expect(publicArticles(normalizeArticles([row], first))[0]).toEqual(visible);

    const updated = normalizeArticles([{ ...row, title: "Güncel başlık", content: content + "<p>Yeni bilgi</p>" }], first);
    const [revised] = publicArticles(updated);
    expect(revised).toMatchObject({ title: "Güncel başlık", slug: visible.slug });
    expect(revised.plainContent).toContain("Yeni bilgi");
    expect(revised.plainContent).not.toContain(term);
    expect(publicArticles([{ ...first[0], slug: "yeni-makale", publishedAt: "2027-01-01T00:00:00Z" }])[0].title).toBe(title);
  });
  it.each([...turkishArticleCopy])("keeps the reviewed copy for %s across feed and archive reads", (slug, review) => {
    const title = review.title?.[0] ?? "Makale";
    const link = '<a href="https://ereteam.com/rolling-forecast" title="rolling forecast">IBM Planning Analytics</a>';
    const content = '<p>Bir örnek ile bir şirket için veri ve planlama.</p>' +
      review.text.map(([from]) => '<strong>' + from + '</strong>').join("") + link;
    const row = { ...item, title, content };
    const [raw] = normalizeArticles([row]);
    const [stored] = normalizeArticles([row], [{ ...raw, slug }]);
    const source = { ...stored, excerpt: review.excerpt[0] };
    const [visible] = publicArticles([source]);
    expect(visible).toMatchObject({ slug, title: review.title?.[1] ?? title, excerpt: review.excerpt[1],
      author: source.author, publishedAt: source.publishedAt, id: source.id });
    expect(visible.content).toContain(raw.content.slice(raw.content.indexOf("<a ")));
    for (const [, to] of review.text) expect(visible.content).toContain('<strong>' + to + '</strong>');
    expect(visible.shareVersion).not.toBe(source.shareVersion);
    expect(source.content).toBe(raw.content);
    const [again] = normalizeArticles([row], [source]);
    expect(publicArticles([{ ...again, excerpt: source.excerpt }])[0]).toEqual(visible);
    const clean = { ...source, title: "Yeni başlık", excerpt: "Yeni özet", content: "<p>Yeni içerik</p>", plainContent: "Yeni içerik" };
    expect(publicArticles([clean])[0]).toEqual(clean);
    const english = { ...source, title: "An English article", language: "en" as const };
    expect(publicArticles([english])[0]).toEqual(english);
  });
  it("inflects altın kayıt in Turkish and keeps lineage articles discoverable", () => {
    const [gold, lineage] = publicArticles(normalizeArticles([
      { title: "Golden Record Nedir? Kurumsal Veri Rehberi", content: "<p>Golden record'un değeri ve golden record'a yazılan bir veri için bir örnek ile golden record’u açıklayalım.</p>" },
      { title: "Best Data Lineage Tools İçin Seçim Kriterleri", content: "<p>Bir kurum için veri ve bir örnek ile ilgili açıklama.</p>" },
    ]));
    expect(gold.plainContent).toBe("Altın kaydın değeri ve altın kayda yazılan bir veri için bir örnek ile altın kaydı açıklayalım.");
    expect(articleMatchesTopic(lineage, "observability")).toBe(true);
    expect(articleSearchScore(lineage, "data lineage")).toBeGreaterThan(0);
    expect(articleSearchScore(gold, "golden record")).toBeGreaterThan(0);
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
