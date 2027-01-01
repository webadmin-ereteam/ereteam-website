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
  expect(store.readArticleHeaders).toHaveBeenCalledTimes(1);
  remote.mockImplementationOnce(async () => rss("New"));
  expect((await getSoroArticle("new"))?.title).toBe("New");
  expect(remote).toHaveBeenCalledTimes(2);
  expect(store.readArticleHeaders).toHaveBeenCalledTimes(2); // a different feed bypasses the index
  expect(store.persistArticles).toHaveBeenCalledTimes(1);
  expect(store.readArticleBodies).not.toHaveBeenCalled();
});
it("shares only a synchronized public index until the half-hour boundary and bypasses it on cron, changes and outages", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-01T10:01:00Z"));
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VERCEL_DEPLOYMENT_ID", "index-test");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  const entries = new Map<string, unknown>();
  let offline = false;
  vi.doMock("next/cache", () => ({
    unstable_cache: (compute: () => Promise<unknown>, keys: string[]) => async () => {
      if (offline) throw new Error("cache offline");
      const key = keys.join(":");
      if (!entries.has(key)) entries.set(key, await compute());
      return entries.get(key);
    },
  }));
  const fresh = normalizeArticles([{ guid: "Fresh", title: "Fresh", description: "Feed content" }]);
  store.readArticleHeaders.mockResolvedValue(headers(fresh));
  const cold = async () => {
    vi.resetModules();
    return import("@/lib/soro");
  };
  try {
    await (await cold()).getSoroArticle("fresh");
    vi.setSystemTime(new Date("2027-01-01T10:29:59Z"));
    const lib = await cold();
    expect((await lib.getSoroArticle("fresh"))?.title).toBe("Fresh");
    expect(store.readArticleHeaders).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date("2027-01-01T10:30:00Z"));
    await lib.getSoroArticle("fresh");
    expect(store.readArticleHeaders).toHaveBeenCalledTimes(2);
    await lib.syncArticleArchive();
    expect(store.readArticleHeaders).toHaveBeenCalledTimes(3);
    remote.mockImplementationOnce(async () => rss("New"));
    expect((await lib.getSoroArticle("new"))?.title).toBe("New");
    expect(store.readArticleHeaders).toHaveBeenCalledTimes(4);
    remote.mockImplementationOnce(async () => rss("New"));
    await (await cold()).getSoroArticle("new");
    expect(store.readArticleHeaders).toHaveBeenCalledTimes(5);
    offline = true;
    expect((await (await cold()).getSoroArticle("fresh"))?.title).toBe("Fresh");
    expect(store.readArticleHeaders).toHaveBeenCalledTimes(6);
    expect(remote).toHaveBeenCalledTimes(7);
  } finally {
    vi.useRealTimers();
    vi.doUnmock("next/cache");
    vi.unstubAllEnvs();
  }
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

it("checks the live bytes every time but only parses a new or edited feed", async () => {
  const Parser = (await import("rss-parser")).default;
  const parse = vi.spyOn(Parser.prototype, "parseString");
  const { getSoroArticle } = await import("@/lib/soro");
  const source = (second: number, body: string) => new Response(`<rss version="2.0"><channel>
    <title>Yayın akışı</title><lastBuildDate>Wed, 16 Dec 2026 10:06:${second} GMT</lastBuildDate>
    <item><guid>same</guid><title>Same</title><description><![CDATA[${body}]]></description></item>
    </channel></rss>`);
  remote.mockImplementationOnce(async () => source(15, "First"))
    .mockImplementationOnce(async () => source(16, "First"))
    .mockImplementationOnce(async () => source(16, "Edit<script>ignored()</script>"));
  expect((await getSoroArticle("same"))?.plainContent).toBe("First");
  expect((await getSoroArticle("same"))?.plainContent).toBe("First");
  expect(parse).toHaveBeenCalledTimes(1);
  expect((await getSoroArticle("same"))?.content).toBe("Edit");
  expect(parse).toHaveBeenCalledTimes(2);
  expect(remote).toHaveBeenCalledTimes(3);
  for (const [url, options] of remote.mock.calls) {
    expect(url.searchParams.has("ereteam_refresh")).toBe(true);
    expect(options.cache).toBe("no-store");
  }
});

it("honors archive URL and date changes while the prepared RSS stays identical", async () => {
  const { getSoroArticle, syncArticleArchive } = await import("@/lib/soro");
  const source = { guid: "Fresh", title: "Fresh", content: "Feed content", description: "Feed content" };
  const [prior] = normalizeArticles([{ guid: "Fresh", title: "Original name", content: "Before", pubDate: "2026-12-12" }]);
  const [expected] = normalizeArticles([source], [prior]);
  expect(expected.publishedAt).toBe(prior.publishedAt);
  expect(expected.slug).toBe("original-name");
  expect(expected.shareVersion).toBe(normalizeArticles([{ ...source, pubDate: "2026-12-12" }])[0].shareVersion);
  store.readArticleHeaders.mockResolvedValueOnce([]);
  expect((await getSoroArticle("fresh"))?.title).toBe("Fresh");
  store.readArticleHeaders.mockResolvedValue(headers([expected]));
  await syncArticleArchive();
  expect((await getSoroArticle("original-name"))?.publishedAt).toBe(prior.publishedAt);
});

it("checks both old blog aliases against one live catalog", async () => {
  const { getArticleByAlias } = await import("@/lib/soro");
  expect((await getArticleByAlias("2025/legacy-Beta", "legacy-Beta"))?.slug).toBe("beta");
  expect(remote).toHaveBeenCalledTimes(1);
});

it("shares only prepared articles with cold workers and bypasses a failed cache", async () => {
  const entries = new Map<string, string>();
  let offline = false;
  vi.stubEnv("VERCEL_DEPLOYMENT_ID", "test-first");
  vi.doMock("next/cache", () => ({
    unstable_cache: (compute: () => Promise<string>, keys: string[]) => async () => {
      if (offline) throw new Error("Cache unavailable");
      const key = keys.join(":");
      if (!entries.has(key)) entries.set(key, await compute());
      return entries.get(key);
    },
  }));
  try {
    const Parser = (await import("rss-parser")).default;
    const parse = vi.spyOn(Parser.prototype, "parseString");
    const read = async (slug: string) => {
      vi.resetModules();
      const { getSoroArticle } = await import("@/lib/soro");
      return getSoroArticle(slug);
    };
    const first = await read("fresh");
    expect(first?.title).toBe("Fresh");
    expect(await read("fresh")).toEqual(first);
    expect(parse).toHaveBeenCalledTimes(1);
    remote.mockImplementationOnce(async () => rss("Edited"));
    expect((await read("edited"))?.title).toBe("Edited");
    vi.stubEnv("VERCEL_DEPLOYMENT_ID", "test-second");
    expect((await read("fresh"))?.title).toBe("Fresh");
    expect(entries.size).toBe(3);
    offline = true;
    remote.mockImplementationOnce(async () => rss("Latest"));
    expect((await read("latest"))?.title).toBe("Latest");
    expect(remote).toHaveBeenCalledTimes(5);
    expect(parse).toHaveBeenCalledTimes(4);
  } finally {
    vi.doUnmock("next/cache");
    vi.unstubAllEnvs();
  }
});

it("shares an identical body query across concurrent lists from one catalog", async () => {
  const { getSoroArticles } = await import("@/lib/soro");
  const [first, second] = await Promise.all([getSoroArticles(), getSoroArticles()]);
  expect(first.some(a => a.slug === "alpha")).toBe(true);
  expect(first).toEqual(second);
  expect(store.readArticleBodies).toHaveBeenCalledTimes(1);
});

it("isolates catalogs and ordered IDs and releases completed or failed queries", async () => {
  const { catalogBodyReader } = await import("@/lib/website/catalog-bodies");
  const backend = vi.fn(async () => initial);
  const read = catalogBodyReader(backend);
  const other = catalogBodyReader(backend);
  const first = read(["a", "b"]);
  expect(read(["a", "b"])).toBe(first);
  await Promise.all([first, read(["b", "a"]), read(["a"]), other(["a", "b"])]);
  expect(backend).toHaveBeenCalledTimes(4);
  backend.mockRejectedValueOnce(new Error("offline"));
  const failure = read(["a", "b"]);
  expect(read(["a", "b"])).toBe(failure);
  await expect(failure).rejects.toThrow("offline");
  await expect(read(["a", "b"])).resolves.toEqual(initial);
  expect(backend).toHaveBeenCalledTimes(6);
});
