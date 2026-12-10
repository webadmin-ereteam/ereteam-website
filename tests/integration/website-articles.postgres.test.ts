import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { normalizeArticles, mergeArticles } from "@/lib/website/article-model";
const testUrl = process.env.TEST_DATABASE_URL;
describe.skipIf(!testUrl)("durable public website archive", () => {
  beforeAll(() => { if (testUrl === process.env.DATABASE_URL) throw new Error("Isolated TEST_DATABASE_URL required"); process.env.DATABASE_URL = testUrl; });
  afterAll(async () => { const globalStore = globalThis as unknown as { websiteArticlePool?: { end(): Promise<void> } }; await globalStore.websiteArticlePool?.end(); });
  it("retains missing feed items and persists edits without changing URLs", async () => {
    const { readArticleArchive, persistArticles } = await import("@/lib/website/article-store");
    const articles = normalizeArticles([{ guid: "archive-test-a", title: "Original planning title", link: "https://ereteam.com/old-planning", content: "<p>Original published text</p>" }]);
    await persistArticles(articles);
    const stored = await readArticleArchive();
    const updated = normalizeArticles([{ guid: "archive-test-a", title: "Updated planning title", link: "https://ereteam.com/new-planning", content: "<p>Updated published text</p>" }, { guid: "archive-test-b", title: "Second article", content: "<p>Second</p>" }], stored);
    await persistArticles(mergeArticles(stored, updated));
    await persistArticles(updated.filter((a) => a.title === "Second article"));
    // Simulate a concurrent editor that read an older archive before a rename.
    await persistArticles([{ ...updated[0], slug: "stale-writer-title", aliases: ["stale-source"] }]);
    const persisted = await readArticleArchive();
    expect(persisted).toHaveLength(2);
    const original = persisted.find((a) => a.id === articles[0].id)!;
    expect(original.slug).toBe("original-planning-title"); expect(original.content).toContain("Updated published text");
    expect(original.aliases).toEqual(expect.arrayContaining(["old-planning", "new-planning", "stale-source", "stale-writer-title"]));
  });
});
