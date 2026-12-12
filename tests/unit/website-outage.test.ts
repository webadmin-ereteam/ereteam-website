import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { websiteLimit } from "@/lib/website/request-limit";
const m = vi.hoisted(() => ({ Missing: class extends Error {}, head: vi.fn(), get: vi.fn(), put: vi.fn(), primary: vi.fn() }));
vi.mock("@vercel/blob", () => ({ BlobNotFoundError: m.Missing, head: m.head, get: m.get, put: m.put }));
vi.mock("@/lib/rateLimit", () => ({ rateLimit: m.primary, getClientIp: () => "192.0.2.55" }));
const request = new Request("https://example.test/");
const offline = { allowed: false, unavailable: true, retryAfterSeconds: 60 };
beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-12T07:15:00Z"));
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test");
  vi.stubEnv("ADMIN_SESSION_SECRET", "fixture");
  m.primary.mockResolvedValue(offline);
  const store = new Map<string, { body: string; etag: string }>();
  m.head.mockImplementation(async (path) => {
    const f = store.get(path);
    if (!f) throw new m.Missing();
    return { etag: f.etag, size: f.body.length };
  });
  m.get.mockImplementation(async (path) => {
    const f = store.get(path);
    return f ? { statusCode: 200, blob: { size: f.body.length, etag: "" }, stream: new Response(f.body).body } : null;
  });
  m.put.mockImplementation(async (path, body, options) => {
    if (store.get(path)?.etag !== options.ifMatch) throw new Error("overlapping write");
    store.set(path, { body, etag: String(Number(options.ifMatch ?? 0) + 1) });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
it("shares exact windows between concurrent callers without storing raw IPs", async () => {
  for (let i = 0; i < 4; i++) expect((await websiteLimit(request, "lead")).allowed).toBe(true);
  const last = await Promise.all([websiteLimit(request, "lead"), websiteLimit(request, "lead")]);
  expect(last.filter(r => r.allowed)).toHaveLength(1);
  expect(last.find(r => !r.allowed)?.retryAfterSeconds).toBe(2700);
  expect(JSON.stringify(m.put.mock.calls)).not.toContain("192.0.2.55");
  for (let i = 0; i < 20; i++) expect((await websiteLimit(request, "chat")).allowed).toBe(true);
  expect((await websiteLimit(request, "chat")).allowed).toBe(false);
  vi.setSystemTime(new Date("2026-12-12T08:00:00Z"));
  expect((await websiteLimit(request, "lead")).allowed).toBe(true);
});
it("honors a normal denial and fails closed if both services fail", async () => {
  m.primary.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 10 });
  expect((await websiteLimit(request, "chat")).allowed).toBe(false);
  expect(m.get).not.toHaveBeenCalled();
  m.put.mockRejectedValue(new Error("storage unavailable"));
  expect(await websiteLimit(request, "chat")).toEqual(offline);
});
