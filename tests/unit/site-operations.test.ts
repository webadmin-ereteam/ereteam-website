import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { mergeState } from "@/lib/operations/state";
import { summary, overdue, systemStatus, threshold } from "@/lib/operations/status";
import { inspectSpark, dailyCheck } from "@/lib/operations/health";
import { GET as status } from "@/app/api/spark/status/route";
import { GET as cron } from "@/app/api/cron/health/route";
import { estimate } from "@/lib/operations/traffic";

const mock = vi.hoisted(() => ({
  chat: vi.fn(), source: vi.fn(), fetch: vi.fn(), write: vi.fn(), usage: vi.fn(), verify: vi.fn(),
}));
vi.mock("@/lib/presales/session", () => ({ verifySessionToken: mock.verify, createSessionToken: async () => "internal" }));
vi.mock("@/lib/website/site-chat", () => ({ serveSiteChat: mock.chat }));
vi.mock("@/lib/soro", () => ({ checkArticleSource: mock.source }));
vi.mock("@/lib/operations/state", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/operations/state")>(), readStatus: async () => ({}), writeStatus: mock.write,
}));
vi.mock("@/lib/operations/traffic", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/operations/traffic")>(), readUsage: mock.usage,
}));

const now = new Date("2026-12-24T13:05:00.000Z");
const heading = (at: string) => '<h1 data-spark-generated="' + at + '" data-spark-source="backup">Gelir ve Pipeline Raporu</h1>';
const fresh = "2026-12-24T11:27:00.000Z";
beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  vi.stubGlobal("fetch", mock.fetch);
  vi.stubEnv("CRON_SECRET", "fixture");
  mock.write.mockResolvedValue({archive:{ok:true, synced:fresh}});
  mock.usage.mockResolvedValue([]);
  mock.source.mockResolvedValue({ slug: "latest", publishedAt: fresh });
  mock.chat.mockResolvedValue(Response.json({ content: "Test reply" }));
  mock.fetch.mockImplementation(async url => new Response(url.endsWith("/spark") ? heading(fresh) :
    url.endsWith("feed.xml") ? "<link>https://www.ereteam.com/insights/articles/latest</link>" :
    '<div class="soro-article-body"><p>Public article</p></div>'));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("counts UTF-8 bytes without retaining inputs and changes level exactly at each threshold", () => {
  expect(estimate("ğ")).toBe(4);
  expect(estimate(null)).toBe(0);
  expect([69,70,89,90,99,100,105].map(n => threshold(n,100))).toEqual([0,70,70,90,90,100,100]);
});

it("handles a quota denial without showing zero and separates December from January estimates", () => {
  const state = summary(now, null, null, null, true);
  expect(state).toMatchObject({ alert:100, quota:null, monitorUnavailable:true });
  const estimate = summary(new Date("2027-01-01T00:01Z"), {}, [
    { day: "2026-12-31", area: "spark", queries: 3, bytes: 5_000_000_000 },
    { day: "2027-01-01", area: "list", queries: 1, bytes: 72 },
  ], null, false);
  expect(estimate).toMatchObject({ alert: 0, quota: { bytes: 72, source: "estimate" } });
});

it("keeps the provider response private and uses the project total even if query aggregates are unavailable", async () => {
  vi.stubEnv("NEON_USAGE_PROJECT_ID", "one");
  vi.stubEnv("NEON_USAGE_API_KEY", "private-key");
  mock.usage.mockRejectedValue(new Error("offline"));
  mock.fetch.mockResolvedValueOnce(Response.json({ project: {id:"one", data_transfer_bytes:4_500_000_000, secret:"private"} }));
  const result = await systemStatus();
  expect(result).toMatchObject({ alert:90, rows:null, quota:{ source:"neon" } });
  expect(JSON.stringify(result)).not.toContain("private");
  await systemStatus();
  expect(mock.fetch).toHaveBeenCalledTimes(1);
});

it("retains the last successful persistence marker on an outage and detects a missed schedule", () => {
  const at = "2026-12-23T03:44:00.000Z";
  const prev = mergeState({}, { archive: { at, ok: true } });
  const failed = mergeState(prev, { archive: { at: "2026-12-24T03:09:00.000Z", ok:false } });
  expect(failed.archive).toMatchObject({ synced:at, ok:false });
  expect(mergeState(failed, prev)).toEqual(failed);
  expect(overdue(at,3,new Date("2026-12-24T03:14:59Z"))).toBe(false);
  expect(overdue(at,3,new Date("2026-12-24T03:15:00Z"))).toBe(true);
});

it("rejects missing, stale or future reports even with an HTTP 200 page", () => {
  for (const html of ["<h1>Login</h1>", heading("2026-12-24T06:20:00Z"), heading("2026-12-25T11:00:00Z")]) {
    expect(inspectSpark(html, now)).toBeUndefined();
  }
  expect(inspectSpark(heading(fresh), now)).toEqual({ generated:fresh, backup:true });
});

it("checks the actual Spark title/date, nonempty chat and newest public article without storing private content", async () => {
  const result = await dailyCheck();
  expect(result).toMatchObject({ spark:{ backup:true }, chat:true, article:true, feed:true, archived:true });
  expect(mock.chat.mock.calls[0][1]).toBe(true);
  expect(mock.fetch.mock.calls.filter(([,opts]) => opts.headers?.Cookie).map(([url]) => url)).toEqual(["https://www.ereteam.com/spark"]);
  expect(JSON.stringify(mock.write.mock.calls)).not.toMatch(/Test reply|internal|Public article/);
});

it("records individual failures even if the site still returns a temporary page and chat responds with whitespace", async () => {
  mock.write.mockResolvedValue({archive:{ ok:false, synced:fresh }});
  mock.chat.mockResolvedValue(Response.json({content:"  "}));
  mock.fetch.mockResolvedValueOnce(new Response("no article")).mockResolvedValue(new Response("This article is temporarily unavailable"));
  const result = await dailyCheck();
  expect(result).toMatchObject({ spark: undefined, chat:false, article:false, feed:true, archived:false });
  expect(mock.write).toHaveBeenCalledOnce();
});

it("never exposes health checks or provider usage without the appropriate authorization", async () => {
  expect((await status(new NextRequest("https://example.test/api/spark/status"))).status).toBe(401);
  expect(mock.verify).toHaveBeenCalledWith(undefined, "spark");
  expect((await cron(new Request("https://example.test/api/cron/health"))).status).toBe(401);
  expect(mock.fetch).not.toHaveBeenCalled();
});

it("returns a degraded response for a failed archive even when all live checks pass", async () => {
  mock.write.mockResolvedValue({archive:{ ok:false, synced:fresh, reason:"database" }});
  const response = await cron(new Request("https://example.test/api/cron/health", { headers: { authorization: "Bearer fixture" } }));
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({ ok:false, check:{ archived:false, chat:true, feed:true, article:true } });
});

it("saves all other results when the assistant never returns", async () => {
  vi.useRealTimers();
  vi.useFakeTimers();
  vi.setSystemTime(now);
  mock.chat.mockReturnValue(new Promise(() => {}));
  const response = cron(new Request("https://example.test/api/cron/health", { headers: { authorization: "Bearer fixture" } }));
  await vi.advanceTimersByTimeAsync(61_000);
  const result = await response;
  expect(result.status).toBe(503);
  expect(mock.write).toHaveBeenCalledWith({check: expect.objectContaining({
    timedOut: ["Site asistanı"], spark: { backup:true, generated:fresh }, chat:false, article:true, feed:true,
  })});
});
