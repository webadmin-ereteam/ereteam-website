import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createHmac } from "node:crypto";
import { proxy } from "@/proxy";
import { createSessionToken, verifySessionToken } from "@/lib/server/session";
import { sessionCookies } from "@/lib/server/cookies";
import { hasCurrentAdminSession } from "@/lib/presales/adminSession";
import { hasBearerToken } from "@/lib/server/secrets";
import { isForeignWrite, readJson } from "@/lib/server/request";
import { formRowCount } from "@/lib/presales/formRows";

const m = vi.hoisted(() => ({ epoch: vi.fn(), get: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: m.get }) }));
vi.mock("@/lib/presales/auth", () => ({ getCurrentSessionEpoch: m.epoch }));

const secret = "isolated-test-only";
const base = "https://example.test";
beforeEach(() => {
  vi.stubEnv("ADMIN_SESSION_SECRET", secret);
  m.epoch.mockResolvedValue(0);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("rejects Spark sessions in Presales even before the first credential change", async () => {
  const token = await createSessionToken(0, "spark");
  m.get.mockReturnValue({ value: token });
  expect(await hasCurrentAdminSession()).toBe(false);
  expect(m.epoch).not.toHaveBeenCalled();
  const req = new NextRequest(base + "/api/presales/admin/chat");
  req.cookies.set(sessionCookies.presales, token);
  expect((await proxy(req)).status).toBe(401);
});

it("redirects Presales sessions away from Spark and preserves the year", async () => {
  const req = new NextRequest(base + "/spark?year=2027");
  req.cookies.set(sessionCookies.spark, await createSessionToken(0, "presales"));
  const response = await proxy(req);
  expect(response.status).toBe(307);
  expect(new URL(response.headers.get("location")!).searchParams.get("next")).toBe("/spark?year=2027");
});

it("honors unexpired legacy admin cookies only for Presales and checks revocation", async () => {
  const data = Buffer.from(JSON.stringify({ exp: Date.now() + 60_000, epoch: 7 })).toString("base64url");
  const token = data + "." + createHmac("sha256", secret).update(data).digest("base64url");
  m.get.mockReturnValue({ value: token });
  m.epoch.mockResolvedValueOnce(7).mockResolvedValueOnce(8);
  expect(await hasCurrentAdminSession()).toBe(true);
  expect(await hasCurrentAdminSession()).toBe(false);
  expect(await verifySessionToken(token, "spark")).toBe(false);
});

it("rejects appended data, missing configuration and expired sessions", async () => {
  vi.useFakeTimers();
  const token = await createSessionToken(0, "spark");
  expect(await verifySessionToken(token + ".extra", "spark")).toBe(false);
  vi.stubEnv("ADMIN_SESSION_SECRET", "");
  expect(await verifySessionToken(token, "spark")).toBe(false);
  vi.stubEnv("ADMIN_SESSION_SECRET", secret);
  vi.advanceTimersByTime(7 * 86_400_000);
  expect(await verifySessionToken(token, "spark")).toBe(false);
});

it("checks the complete cron authorization header and fails closed", () => {
  const req = (authorization: string) => new Request(base, { headers: { authorization } });
  expect(hasBearerToken(req("Bearer secret"), "secret")).toBe(true);
  expect(hasBearerToken(req("secret"), "secret")).toBe(false);
  expect(hasBearerToken(req("Bearer undefined"), undefined)).toBe(false);
  expect(hasBearerToken(req("Bearer abcd"), "üab")).toBe(false);
});

it("refuses foreign browser writes even between sibling sites", () => {
  const post = (headers: HeadersInit) => new Request(base, { method: "POST", headers });
  expect(isForeignWrite(post({ origin: base }))).toBe(false);
  expect(isForeignWrite(post({ origin: "https://sub.example.test" }))).toBe(true);
  expect(isForeignWrite(post({ "sec-fetch-site": "cross-site" }))).toBe(true);
});

it("counts actual UTF-8 bytes, allows a valid boundary and rejects malformed bodies", async () => {
  const post = (body: string) => new Request(base, { method: "POST", body });
  expect(await readJson(post('"İ"'), 4)).toBe("İ");
  expect(await readJson(post('"İ"'), 3)).toBeNull();
  expect(await readJson(post("{"))).toBeNull();
});

it.each(["Infinity", "-1", "1.5", "999999999"])("rejects invalid editor counts %s", value => {
  const form = new FormData();
  form.set("questionCount", value);
  expect(() => formRowCount(form, "questionCount")).toThrow();
});
