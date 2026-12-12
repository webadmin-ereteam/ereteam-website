import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { normalizeArticles, type WebsiteArticle } from "@/lib/website/article-model";

const store = vi.hoisted(() => ({
  readArticleHeaders: vi.fn(), readArticleBodies: vi.fn(), persistArticles: vi.fn(),
}));
vi.mock("@/lib/website/article-store", () => store);

const initial = normalizeArticles(["Alpha", "Beta"].map(title => ({
  guid: title, title, content: "<p>Original</p>", link: "https://ereteam.com/legacy-" + title,
})));
const headers = (rows: WebsiteArticle[]) => rows.map(({ content, plainContent, ...meta }) => {
  expect(content).toBeTruthy();
  expect(plainContent).toBeTruthy();
  return JSON.parse(JSON.stringify(meta));
});
const rss = (name = "Fresh") => new Response(`<rss version="2.0"><channel><title>Test</title><item>
  <guid>${name}</guid><title>${name}</title><description>Feed content</description></item></channel></rss>`);
const remote = vi.fn();
beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubGlobal("fetch", remote);
  remote.mockImplementation(() => Promise.resolve(rss()));
  store.readArticleHeaders.mockResolvedValue(headers(initial));
  store.readArticleBodies.mockImplementation(async (ids: string[]) => initial.filter(a => ids.includes(a.id)));
  store.persistArticles.mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllGlobals());

it("reads a single archived body and resolves aliases without loading other text", async () => {
  const { getSoroArticle, getArticleByAlias } = await import("@/lib/soro");
  expect((await getSoroArticle("alpha"))?.content).toContain("Original");
  expect(store.readArticleBodies).toHaveBeenCalledWith([initial[0].id]);
  expect((await getArticleByAlias("legacy-Beta"))?.slug).toBe("beta");
  expect(await getSoroArticle("unknown")).toBeUndefined();
  await getSoroArticle("alpha");
  expect(store.readArticleBodies).toHaveBeenCalledTimes(1);
  expect(store.persistArticles.mock.calls[0][0].map((a: WebsiteArticle) => a.slug)).toEqual(["fresh"]);
});
it("checks RSS on every sequential request without re-writing unchanged posts", async () => {
  const fresh = normalizeArticles([{ guid: "Fresh", title: "Fresh", description: "Feed content", content: "Feed content" }]);
  store.readArticleHeaders.mockResolvedValue(headers(fresh));
  const { getSoroArticle } = await import("@/lib/soro");
  expect((await getSoroArticle("fresh"))?.title).toBe("Fresh");
  expect(store.persistArticles).not.toHaveBeenCalled();
  remote.mockImplementationOnce(async () => rss("New"));
  expect((await getSoroArticle("new"))?.title).toBe("New");
  expect(remote).toHaveBeenCalledTimes(2);
  expect(store.readArticleHeaders).toHaveBeenCalledTimes(1);
  expect(store.persistArticles).toHaveBeenCalledTimes(1);
  expect(store.readArticleBodies).not.toHaveBeenCalled();
});
it("uses the bundled archive and fresh feed during outages, but never marks a failed sync successful", async () => {
  store.readArticleHeaders.mockRejectedValue(new Error("offline"));
  const { getSoroArticles, syncArticleArchive } = await import("@/lib/soro");
  const all = await getSoroArticles();
  expect(all.length).toBeGreaterThan(90);
  expect(all.some(a => a.slug === "fresh")).toBe(true);
  expect(store.persistArticles).not.toHaveBeenCalled();
  await expect(syncArticleArchive()).rejects.toThrow("archive read failed");
});
it("uses archived edits when RSS fails and rejects failed cron writes", async () => {
  remote.mockRejectedValueOnce(new Error("RSS unavailable"));
  const { getSoroArticle, syncArticleArchive } = await import("@/lib/soro");
  expect((await getSoroArticle("alpha"))?.content).toContain("Original");
  store.persistArticles.mockRejectedValue(new Error("offline"));
  await expect(syncArticleArchive()).rejects.toThrow("archive write failed");
});

it("does not report a successful daily sync when only fallback content is available", async () => {
  vi.stubEnv("CRON_SECRET", "sync-fixture");
  try {
    store.readArticleHeaders.mockRejectedValue(new Error("private database error"));
    const { GET } = await import("@/app/api/cron/articles/route");
    const r = await GET(new Request("http://localhost/api/cron/articles", { headers: { authorization: "Bearer sync-fixture" } }));
    expect(r.status).toBe(503);
    expect(await r.text()).not.toContain("private database error");
  } finally {
    vi.unstubAllEnvs();
  }
});
it("respects RSS backoff and retains the latest bundled posts even when both sources fail", async () => {
  store.readArticleHeaders.mockRejectedValue(new Error("offline"));
  remote.mockImplementation(async () => new Response(null, { status: 403, headers: { "retry-after": "30" } }));
  const { getSoroArticles, getSoroArticle } = await import("@/lib/soro");
  expect((await getSoroArticles()).length).toBeGreaterThanOrEqual(96);
  expect((await getSoroArticle("energy-sector-capex-and-opex-planning-that-works"))?.content).toBeTruthy();
  expect(remote).toHaveBeenCalledTimes(1);
  expect(store.readArticleHeaders).toHaveBeenCalledTimes(1);
});
