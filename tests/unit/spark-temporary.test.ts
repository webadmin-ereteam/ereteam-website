import { gunzipSync } from "node:zlib";
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ auth: vi.fn(), index: vi.fn(), collect: vi.fn() }));
vi.mock("@/lib/presales/session", () => ({ verifySessionToken: m.auth }));
vi.mock("@/lib/spark/cache", () => ({ readSparkIndex: m.index }));
vi.mock("@/lib/spark/collector", () => ({ collectSparkCurrentAndPlanning: m.collect }));
const request = (explicit = true) => new NextRequest("https://example.test/api/spark/temporary", {
  method: "POST", headers: { cookie: "spark_session=sample", "X-Spark-Report": explicit ? "temporary" : "" },
});
beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  m.auth.mockResolvedValue(true);
  m.index.mockRejectedValue(new Error("offline"));
});
it("requires Spark authentication, an explicit request and an unavailable report store", async () => {
  const { POST } = await import("@/app/api/spark/temporary/route");
  m.auth.mockResolvedValueOnce(false);
  expect((await POST(request())).status).toBe(401);
  expect(m.auth).toHaveBeenCalledWith("sample", "spark");
  expect((await POST(request(false))).status).toBe(403);
  expect(m.index).not.toHaveBeenCalled();
  m.index.mockResolvedValue({ currentYear: 2026, availableYears: [2026] });
  expect((await POST(request())).status).toBe(409);
  expect(m.collect).not.toHaveBeenCalled();
});
it("shares one read across concurrent requests, keeps results private and detects recovery", async () => {
  const { POST } = await import("@/app/api/spark/temporary/route");
  const reports = { current: { data: { year: 2026 } }, planning: { data: { year: 2027 } } };
  m.collect.mockResolvedValue(reports);
  const responses = await Promise.all([POST(request()), POST(request())]);
  responses.push(await POST(request()));
  for (const r of responses) {
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("private, no-store");
    expect(r.headers.get("content-type")).toBe("application/gzip");
    expect(JSON.parse(gunzipSync(await r.arrayBuffer()).toString())).toEqual(reports);
  }
  expect(m.collect).toHaveBeenCalledTimes(1);
  m.auth.mockResolvedValueOnce(false);
  expect((await POST(request())).status).toBe(401);
  m.index.mockResolvedValueOnce({});
  expect((await POST(request())).status).toBe(409);
});
it("redacts source errors and backs off on collection failure", async () => {
  const { POST } = await import("@/app/api/spark/temporary/route");
  m.collect.mockRejectedValue(new Error("sensitive source details"));
  const r = await POST(request());
  expect(r.status).toBe(503);
  expect(await r.text()).not.toContain("sensitive");
  expect((await POST(request())).status).toBe(429);
  expect(m.collect).toHaveBeenCalledTimes(1);
});
