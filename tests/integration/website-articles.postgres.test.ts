import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { normalizeArticles, mergeArticles } from "@/lib/website/article-model";
const testUrl = process.env.TEST_DATABASE_URL;
describe.skipIf(!testUrl)("durable public website archive", () => {
  beforeAll(() => { if (testUrl === process.env.DATABASE_URL) throw new Error("Isolated TEST_DATABASE_URL required"); process.env.DATABASE_URL = testUrl; });
  afterAll(async () => { const globalStore = globalThis as unknown as { websiteArticlePool?: { end(): Promise<void> } }; await globalStore.websiteArticlePool?.end(); });
  it("reconstructs matching versions only, keeping database aliases, attribution and revisions", async () => {
    const { readArticleHeaders, persistArticles } = await import("@/lib/website/article-store");
    const seed = normalizeArticles([
      { guid: "compact-a", title: "Bundled A", content: "<p>Original</p>", enclosure: { url: "https://example.org/a.png" }, pubDate: "2026-12-01" },
      { guid: "compact-b", title: "Bundled B", content: "<p>No optional fields</p>" },
      { guid: "compact-c", title: "Before", content: "<p>Before</p>" },
    ]);
    const changed = normalizeArticles([
      { guid: "compact-c", title: "After", content: "<p>Edited</p>" },
      { guid: "compact-d", title: "Archive only", content: "<p>New</p>" },
    ], seed);
    await persistArticles([{ ...seed[0], author: "Updated", aliases: ["extra-path"] }, seed[1], ...changed]);
    const complete = await readArticleHeaders();
    const compact = await readArticleHeaders(seed);
    expect(compact).toHaveLength(complete.length);
    expect(compact).toEqual(expect.arrayContaining(complete));
    expect(compact.find(a => a.id === seed[0].id)).toMatchObject({ author: "Updated", aliases: ["extra-path"] });
    expect(compact.find(a => a.id === seed[2].id)?.title).toBe("After");
  });
  it("retains missing feed items and persists edits without changing URLs", async () => {
    const { readArticleHeaders, readArticleBodies, persistArticles } = await import("@/lib/website/article-store");
    const articles = normalizeArticles([{ guid: "archive-test-a", title: "Original planning title", link: "https://ereteam.com/old-planning", content: "<p>Original published text</p>" }]);
    await persistArticles(articles);
    const stored = await readArticleBodies(articles.map(a => a.id));
    const updated = normalizeArticles([{ guid: "archive-test-a", title: "Updated planning title", link: "https://ereteam.com/new-planning", content: "<p>Updated published text</p>" }, { guid: "archive-test-b", title: "Second article", content: "<p>Second</p>" }], stored);
    await persistArticles(mergeArticles(stored, updated));
    await persistArticles(updated.filter((a) => a.title === "Second article"));
    // Simulate a concurrent editor that read an older archive before a rename.
    await persistArticles([{ ...updated[0], slug: "stale-writer-title", aliases: ["stale-source"] }]);
    const headers = (await readArticleHeaders()).filter(a => updated.some(u => u.id === a.id));
    expect(headers.every(h => !("content" in h) && !("plainContent" in h))).toBe(true);
    expect(await readArticleBodies([articles[0].id])).toHaveLength(1);
    const persisted = await readArticleBodies(updated.map(a => a.id));
    expect(persisted).toHaveLength(2);
    const original = persisted.find((a) => a.id === articles[0].id)!;
    expect(original.slug).toBe("original-planning-title"); expect(original.content).toContain("Updated published text");
    expect(original.aliases).toEqual(expect.arrayContaining(["old-planning", "new-planning", "stale-source", "stale-writer-title"]));
  });
});
