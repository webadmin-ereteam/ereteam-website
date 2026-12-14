import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { gunzipSync, gzipSync } from "node:zlib";
import type { WebsiteArticle } from "@/lib/website/article-model";

const store = vi.hoisted(() => ({
  readArticleHeaders: vi.fn(), readArticleBodies: vi.fn(), persistArticles: vi.fn(),
  read: vi.fn(), put: vi.fn(), remote: vi.fn(),
}));
vi.mock("@/lib/website/article-store", () => store);
vi.mock("@/lib/private-blob", () => ({ privateBlobForUpdate: store.read }));
vi.mock("@vercel/blob", () => ({ put: store.put }));

function feed(name: string, guid = name) {
  return new Response(`<rss version="2.0"><channel><title>Feed</title><item>
    <guid>${guid}</guid><title>${name}</title><link>https://www.ereteam.com/old-${guid}</link>
    <description>Text ${name}</description></item></channel></rss>`);
}
let bytes: Buffer | undefined;
let version: number;
beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "fixture");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubGlobal("fetch", store.remote);
  store.remote.mockImplementation(async () => feed("Fresh"));
  store.readArticleHeaders.mockRejectedValue(new Error("Neon offline"));
  store.readArticleBodies.mockResolvedValue([]);
  bytes = undefined;
  version = 0;
  store.read.mockImplementation(async () => bytes ? {
    blob: { size: bytes.length, etag: String(version) }, stream: new Response(new Uint8Array(bytes)).body,
  } : null);
  store.put.mockImplementation(async (path, body, opts) => {
    if (!path.startsWith("website/articles/") || opts.access !== "private") throw new Error("Wrong store");
    if (version ? opts.ifMatch !== String(version) : opts.allowOverwrite !== false) throw new Error("Wrong version");
    bytes = Buffer.from(body);
    return { etag: String(++version) };
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("preserves the latest article across cold starts if both sources fail, with its original URL and aliases", async () => {
  const first = await import("@/lib/soro");
  expect((await first.getSoroArticle("fresh"))?.title).toBe("Fresh");
  await first.getSoroArticles();
  expect(store.put).toHaveBeenCalledTimes(1);
  expect(JSON.parse(gunzipSync(bytes!).toString())).toHaveLength(1);
  vi.resetModules();
  store.remote.mockRejectedValue(new Error("RSS unavailable"));
  const cold = await import("@/lib/soro");
  expect((await cold.getSoroArticle("fresh"))?.plainContent).toBe("Text Fresh");
  expect((await cold.getArticleByAlias("old-Fresh"))?.slug).toBe("fresh");
  expect((await cold.getSoroArticles()).filter(a => a.slug === "fresh")).toHaveLength(1);
  expect((await cold.resolveSoroArticle("uncertain")).unavailable).toBe(true);
  expect(store.persistArticles).not.toHaveBeenCalled();
});

it("checks for articles saved by another instance when RSS fails immediately after an empty read", async () => {
  const { readArticleChanges } = await import("@/lib/website/article-backup");
  const { normalizeArticles } = await import("@/lib/website/article-model");
  const { getSoroArticle } = await import("@/lib/soro");
  expect(await readArticleChanges()).toEqual([]);
  bytes = gzipSync(JSON.stringify(normalizeArticles([{ title: "Parallel", content: "New text" }])));
  version = 1;
  store.remote.mockRejectedValue(new Error("RSS unavailable"));
  expect((await getSoroArticle("parallel"))?.plainContent).toBe("New text");
  expect(store.put).not.toHaveBeenCalled();
});

it("continues scheduled collection during a Neon outage and reconciles posts outside the RSS window on recovery", async () => {
  const first = await import("@/lib/soro");
  await expect(first.syncArticleArchive()).rejects.toThrow("archive read failed");
  expect(store.put).toHaveBeenCalledTimes(1);
  store.remote.mockImplementation(async () => feed("Next"));
  store.readArticleHeaders.mockResolvedValue([]);
  vi.resetModules();
  const after = await import("@/lib/soro");
  await after.syncArticleArchive();
  const rows: WebsiteArticle[] = store.persistArticles.mock.calls[0][0];
  expect(rows.map(a => a.title)).toEqual(expect.arrayContaining(["Fresh", "Next"]));
  expect(new Set(rows.map(a => a.id)).size).toBe(rows.length);
  expect((await after.resolveSoroArticle("unknown")).unavailable).toBe(false);
});

it("keeps the URL of a renamed story, and restores the edited version during backoff", async () => {
  const lib = await import("@/lib/soro");
  await lib.getSoroArticles();
  store.remote.mockImplementationOnce(async () => feed("Renamed", "Fresh"));
  expect((await lib.getSoroArticle("fresh"))?.title).toBe("Renamed");
  expect(version).toBe(2);
  vi.resetModules();
  store.remote.mockImplementation(async () => new Response(null, { status: 503, headers: { "Retry-After": "60" } }));
  const cold = await import("@/lib/soro");
  expect((await cold.getSoroArticle("fresh"))?.title).toBe("Renamed");
  expect((await cold.getArticleByAlias("renamed"))?.slug).toBe("fresh");
});

it("merges concurrent publications and never replaces the prior copy with an empty feed", async () => {
  const lib = await import("@/lib/soro");
  await lib.getSoroArticles();
  store.remote.mockImplementation(async () => feed("Other"));
  store.put.mockImplementationOnce(async () => { version++; throw new Error("Version conflict"); });
  await lib.getSoroArticles();
  expect(JSON.parse(gunzipSync(bytes!).toString()).map((x: WebsiteArticle) => x.title)).toEqual(["Fresh", "Other"]);
  store.remote.mockImplementation(async () => new Response("<rss version='2.0'><channel/></rss>"));
  await lib.getSoroArticles();
  expect(store.put).toHaveBeenCalledTimes(3);
});

it("keeps serving and retries after a private store outage", async () => {
  const lib = await import("@/lib/soro");
  store.put.mockRejectedValueOnce(new Error("offline")).mockRejectedValueOnce(new Error("offline"));
  expect((await lib.getSoroArticle("fresh"))?.title).toBe("Fresh");
  expect(bytes).toBeUndefined();
  store.remote.mockRejectedValue(new Error("offline"));
  expect((await lib.getSoroArticle("fresh"))?.title).toBe("Fresh");
  expect(bytes).toBeDefined();
});

it("ignores differences in derived fields on otherwise identical bundled stories", async () => {
  const { normalizeArticles } = await import("@/lib/website/article-model");
  const [base] = normalizeArticles([{ guid: "Fresh", title: "Fresh", content: "Text Fresh",
    link: "https://www.ereteam.com/old-Fresh" }]);
  vi.doMock("@/content/soro/archive.json", () => ({
    default: [{ ...base, language: undefined, modifiedAt: undefined, aliases: base.aliases.toReversed() }],
  }));
  try {
    const lib = await import("@/lib/soro");
    expect((await lib.getSoroArticle("fresh"))?.content).toBe("Text Fresh");
    expect(store.put).not.toHaveBeenCalled();
  } finally {
    vi.doUnmock("@/content/soro/archive.json");
  }
});
