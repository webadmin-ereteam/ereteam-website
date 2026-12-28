import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import SparkLogin from "@/app/spark/login/page";
import { verifySparkLogin } from "@/lib/spark/loginLimit";
import { loginSpark } from "@/lib/spark/sessionActions";
import { sparkLoginPath } from "@/lib/spark/sessionPath";

const m = vi.hoisted(() => ({
  Missing: class extends Error {}, head: vi.fn(), get: vi.fn(), put: vi.fn(),
  database: vi.fn(), clear: vi.fn(), verify: vi.fn(), cookie: vi.fn(), createToken: vi.fn(),
}));
vi.mock("@vercel/blob", () => ({ BlobNotFoundError: m.Missing, head: m.head, get: m.get, put: m.put }));
vi.mock("@/lib/server/db", () => ({ prisma: { rateLimitBucket: { deleteMany: m.clear } } }));
vi.mock("@/lib/rateLimit", () => ({ consumeRateLimitBucket: m.database }));
vi.mock("@/lib/server/passwordHash", () => ({ verifyPassword: m.verify }));
vi.mock("@/lib/server/session", () => ({ createSessionToken: m.createToken, SESSION_MAX_AGE_SECONDS: 3600 }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(url); } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: m.cookie }) }));

const start = Date.parse("2026-12-14T09:00:00Z");
const path = "spark/v1/login-limit.json";
const count = () => JSON.parse(body!).attempts.length;
let body: string | undefined;
let version: number;

function persist(key: string, value: string, options: { ifMatch?: string }) {
  if (key !== path || options.ifMatch !== (version ? String(version) : undefined)) throw new Error("competing writer");
  body = value;
  version++;
}

function form(next = "/spark") {
  const data = new FormData();
  data.set("next", next);
  data.set("password", "synthetic-input");
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(start + 3 * 60_000 + 500);
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "mock-store");
  vi.stubEnv("SPARK_PASSWORD", "synthetic-secret");
  body = undefined;
  version = 0;
  m.head.mockImplementation(async () => {
    if (!body) throw new m.Missing();
    return { etag: String(version), size: body.length };
  });
  m.get.mockImplementation(async () => ({
    statusCode: 200, blob: { size: body?.length, etag: "download-version" }, stream: new Response(body).body,
  }));
  m.put.mockImplementation(persist);
  m.database.mockResolvedValue({ allowed: false, unavailable: true, retryAfterSeconds: 60 });
  m.verify.mockResolvedValue(false);
  m.createToken.mockResolvedValue("synthetic-token");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("shares all six attempts across normal and annual destinations during Neon outage and recovery", async () => {
  const year = "/spark?year=2027";
  for (let i = 0; i < 6; i++) {
    if (i === 3) m.database.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
    const next = i % 2 ? year : "/spark";
    await expect(loginSpark(form(next))).rejects.toThrow(sparkLoginPath(next, "1"));
  }
  m.verify.mockResolvedValue(true);
  await expect(loginSpark(form(year))).rejects.toThrow(sparkLoginPath(year, "locked", 7));
  vi.setSystemTime(start + 599_999);
  await expect(loginSpark(form())).rejects.toThrow(sparkLoginPath("/spark", "locked", 1));
  expect(m.verify).toHaveBeenCalledTimes(6);
  expect(m.put).toHaveBeenCalledTimes(6);
  expect(m.put.mock.calls[0][2]).toMatchObject({ access: "private", allowOverwrite: false, addRandomSuffix: false });
  expect(m.put.mock.calls[1][2]).toMatchObject({ access: "private", allowOverwrite: true, ifMatch: "1" });
  expect(m.get).toHaveBeenCalledWith(path, expect.objectContaining({ access: "private", useCache: false }));
  expect(body).not.toMatch(/synthetic|spark|year|password/);
  expect(m.cookie).not.toHaveBeenCalled();
  vi.setSystemTime(start + 600_000);
  await expect(loginSpark(form(year))).rejects.toThrow(year);
  expect(m.cookie).toHaveBeenCalledWith("spark_session", "synthetic-token", expect.objectContaining({ httpOnly: true }));
  expect(m.createToken).toHaveBeenCalledWith(0, "spark");
  expect(m.database).not.toHaveBeenCalled();
  expect(count()).toBe(0);
});

it("reserves a maximum of six slots even during a concurrent first create and conflicting updates", async () => {
  const result = await Promise.all(Array.from({ length: 12 }, () => verifySparkLogin(m.verify)));
  expect(result.filter(r => r.status === "invalid")).toHaveLength(6);
  expect(result.filter(r => r.status === "locked")).toHaveLength(6);
  expect(m.verify).toHaveBeenCalledTimes(6);
  expect(count()).toBe(6);
  expect(version).toBe(6);
});

it("clears failures after success without dropping concurrent later attempts", async () => {
  for (let i = 0; i < 4; i++) await verifySparkLogin(m.verify);
  const success = await verifySparkLogin(async () => {
    await verifySparkLogin(m.verify);
    return true;
  });
  expect(success.status).toBe("authorized");
  expect(count()).toBe(1);
  await verifySparkLogin(async () => true);
  expect(count()).toBe(0);
  for (let i = 0; i < 6; i++) expect((await verifySparkLogin(m.verify)).status).toBe("invalid");
});

it("does not let a late success from the old window clear the next window", async () => {
  await verifySparkLogin(async () => {
    vi.setSystemTime(start + 600_000);
    await verifySparkLogin(m.verify);
    return true;
  });
  expect(count()).toBe(1);
  expect(JSON.parse(body!).start).toBe(start + 600_000);
});

it("reconciles a committed reservation with a lost acknowledgement exactly once", async () => {
  m.put.mockImplementationOnce((key, value, options) => {
    persist(key, value, options);
    throw new Error("timeout");
  });
  expect((await verifySparkLogin(m.verify)).status).toBe("invalid");
  expect(count()).toBe(1);
  expect(m.put).toHaveBeenCalledTimes(1);
});

it.each(["read", "write", "invalid", "future", "unversioned"])("blocks unverifiable %s state without jumping to another store", async reason => {
  m.database.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
  if (reason === "read") m.head.mockRejectedValue(new Error("offline"));
  if (reason === "write") m.put.mockRejectedValue(new Error("offline"));
  if (reason === "invalid") body = JSON.stringify({ start, attempts: [1] });
  if (reason === "future") body = JSON.stringify({ start: start + 600_000, attempts: [] });
  if (reason === "unversioned") m.head.mockResolvedValue({ etag: "", size: 0 });
  const year = "/spark?year=2025";
  await expect(loginSpark(form(year))).rejects.toThrow(sparkLoginPath(year, "unavailable"));
  expect(m.database).not.toHaveBeenCalled();
  expect(m.verify).not.toHaveBeenCalled();
  expect(m.cookie).not.toHaveBeenCalled();
});

it("does not create a session if successful verification cannot be committed", async () => {
  m.verify.mockImplementationOnce(async () => {
    m.put.mockRejectedValue(new Error("offline"));
    return true;
  });
  await expect(loginSpark(form())).rejects.toThrow(sparkLoginPath("/spark", "unavailable"));
  expect(m.createToken).not.toHaveBeenCalled();
  expect(m.cookie).not.toHaveBeenCalled();
});

it("uses only the Spark atomic bucket in an environment without Blob and fails closed without either service", async () => {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  await expect(loginSpark(form())).rejects.toThrow(sparkLoginPath("/spark", "unavailable"));
  m.database.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 61 });
  await expect(loginSpark(form())).rejects.toThrow(sparkLoginPath("/spark", "locked", 2));
  expect(m.verify).not.toHaveBeenCalled();
  expect(m.database).toHaveBeenCalledWith(expect.anything(), "login-failures:spark", 6, 600_000);
  m.database.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
  m.verify.mockResolvedValue(true);
  await expect(loginSpark(form())).rejects.toThrow("/spark");
  expect(m.clear).toHaveBeenCalledWith({ where: { key: "login-failures:spark", windowStart: new Date(start) } });
  expect(m.cookie).toHaveBeenCalledTimes(1);
  expect(m.head).not.toHaveBeenCalled();
});

it("shows a temporary outage separately from invalid credentials and keeps the safe return path", async () => {
  const render = async (error: string, retry?: string) => renderToStaticMarkup(await SparkLogin({
    searchParams: Promise.resolve({ error, retry, next: "/spark?year=2027" }),
  }));
  const unavailable = await render("unavailable");
  expect(unavailable).toContain("Giriş şu anda doğrulanamıyor");
  expect(unavailable).not.toContain("Şifre hatalı.");
  expect(unavailable).toContain('name="next" value="/spark?year=2027"');
  expect(await render("locked", "3")).toContain("3 dakika");
  expect(await render("locked", "9999")).not.toContain("9999");
});

it.each([undefined, null, {}, { get: "invalid" }])("rejects malformed login input before authentication (%#)", async (input) => {
  await expect(loginSpark(input as unknown as FormData)).rejects.toThrow(sparkLoginPath("/spark", "1"));
  expect(m.verify).not.toHaveBeenCalled();
  expect(m.createToken).not.toHaveBeenCalled();
  expect(m.cookie).not.toHaveBeenCalled();
});
