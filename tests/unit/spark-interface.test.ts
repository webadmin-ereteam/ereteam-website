import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { compactContext, sparkContextLimits } from "@/lib/spark/chatContext";
import type { SparkChatExecutionResult } from "@/lib/spark/chat";
import { hygieneOutcome, refreshConfirmed, summarizePastMonths } from "@/lib/spark/reportView";
import type { SparkRecord } from "@/lib/spark/types";
import { sparkLoginPath, sparkReturnPath } from "@/lib/spark/sessionPath";
import { loginSpark } from "@/lib/spark/sessionActions";
import { POST } from "@/app/api/spark/chat/route";

const mocks = vi.hoisted(() => ({ lock: vi.fn(), password: vi.fn(), execute: vi.fn() }));
vi.mock("@/lib/presales/db", () => ({ prisma: { rateLimitBucket: { deleteMany: vi.fn() } } }));
vi.mock("@/lib/presales/passwordHash", () => ({ verifyPassword: mocks.password }));
vi.mock("@/lib/presales/session", () => ({ verifySessionToken: async () => true, createSessionToken: async () => "test", SESSION_MAX_AGE_SECONDS: 300 }));
vi.mock("@/lib/rateLimit", () => ({ consumeRateLimitBucket: mocks.lock, rateLimit: async () => ({ allowed: true }), getClientIp: () => "test" }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(url); } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: vi.fn() }) }));
vi.mock("@/lib/spark/chat", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/spark/chat")>(), executeSparkChatQuery: mocks.execute,
}));

afterEach(() => vi.unstubAllEnvs());

describe("Spark report view", () => {
  const deal: SparkRecord = { objectType: "Deal", id: "1", name: "Örnek", amount: 1000, weightedAmount: 500, url: "/1" };
  const order: SparkRecord = { objectType: "Order", id: "1", name: "Başka", amount: 200, url: "/2" };
  const invoice: SparkRecord = { objectType: "Invoice", id: "1", name: "Deneme", amount: -20, url: "/3" };

  it("keeps past invoices, orders, deals and weighted totals linked to their period", () => {
    const months = [
      { label: "Ekim", month: 10, invoices: [invoice], orders: [], deals: [], weightedPipeline: 0 },
      { label: "Kasım", month: 11, invoices: [], orders: [order], deals: [deal], weightedPipeline: 500 },
    ];
    expect(summarizePastMonths(months)).toEqual({
      label: "Ekim – Kasım", invoices: [invoice], orders: [order], deals: [deal], weightedPipeline: 500,
    });
    expect(summarizePastMonths(months.slice(0, 1)).label).toBe("Ekim");
    expect(summarizePastMonths([]).label).toBe("");
  });

  it("removes only confirmed updates and accounts for every unconfirmed record", () => {
    const response = { updated: [deal], conflicts: [invoice] };
    expect(hygieneOutcome([deal, order, invoice], response)).toMatchObject({
      updated: [deal], conflicts: [invoice], failed: [order],
    });
    expect(hygieneOutcome([order], { updated: [order], failed: [order] }).updated).toEqual([]);
  });

  it("requires a newer timestamp to be visible before announcing a successful refresh", () => {
    const previous = "2026-12-12T14:05:00+03:00";
    const expected = "2026-12-12T14:08:00+03:00";
    expect(refreshConfirmed(previous, expected, previous)).toBe(false);
    expect(refreshConfirmed(previous, previous, expected)).toBe(false);
    expect(refreshConfirmed(previous, expected, "invalid")).toBe(false);
    expect(refreshConfirmed(previous, expected, "2026-12-12T11:08:00Z")).toBe(true);
    expect(refreshConfirmed(previous, expected, "2026-12-12T11:09:00Z")).toBe(true);
  });

  it("keeps the report year after expiration, a wrong password, lockout and login", async () => {
    vi.stubEnv("SPARK_PASSWORD", "test");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    const year = "/spark?year=2027";
    const form = new FormData();
    form.set("next", new URL(sparkLoginPath(year), "https://example.test").searchParams.get("next")!);
    form.set("password", "test");
    mocks.lock.mockResolvedValue({ allowed: true });
    mocks.password.mockResolvedValueOnce(false);
    await expect(loginSpark(form)).rejects.toThrow(sparkLoginPath(year, "1"));
    mocks.lock.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 299 });
    await expect(loginSpark(form)).rejects.toThrow(sparkLoginPath(year, "locked", 5));
    mocks.lock.mockResolvedValueOnce({ allowed: false, unavailable: true });
    await expect(loginSpark(form)).rejects.toThrow(sparkLoginPath(year, "unavailable"));
    mocks.password.mockResolvedValueOnce(true);
    await expect(loginSpark(form)).rejects.toThrow(year);
  });

  it.each(["https://example.test", "/spark/login", "/spark?year=2027&year=2028", "/other", null])(
    "falls back to the local dashboard for invalid return path %s",
    (path) => expect(sparkReturnPath(path)).toBe("/spark"),
  );

  it("accepts a follow-up to 25 groups without including customer names or amounts", async () => {
    vi.stubEnv("GROQ_API_KEY", "test");
    mocks.execute.mockResolvedValue({ kind: "text", title: "Yanıt", text: "Örnek" });
    const result: SparkChatExecutionResult = {
      kind: "breakdown", title: "Müşteri kırılımı", recordCount: 100, source: "live_hubspot", groupLabel: "Müşteri",
      interpretation: "", queriedAt: "2026-12-12T14:00:00Z", summary: "Özet",
      queryContext: {
        object: "invoices", associatedDealFilters: [], groupBy: "company",
        filters: [{ property: "hs_invoice_date", operator: "gte", value: "2026-12-01" }],
        aggregate: { operation: "sum", property: "hs_amount_billed" },
      },
      items: Array.from({ length: 25 }, (_, index) => ({
        label: "Kurumsal müşteri " + index, key: String(index), value: 12345, formattedValue: "$12,345", recordCount: 4,
      })),
    };
    const history = Array.from({ length: 8 }, (_, index) => ({ question: "Bu ay müşteri bazında " + index, result }));
    const context = compactContext([...history, { question: "Hata", error: "Örnek" }]);
    expect(context).toHaveLength(sparkContextLimits.history);
    expect(JSON.stringify(context)).not.toMatch(/Kurumsal müşteri|12,345/);
    expect(context.at(-1)?.result.queryContext).toEqual(result.queryContext);
    const question = "Peki geçen ay?";
    const response = await POST(new NextRequest("https://example.test/api/spark/chat", {
      method: "POST", body: JSON.stringify({ question, context }),
    }));
    expect(response.status).toBe(200);
    expect(mocks.execute).toHaveBeenCalledWith(question, "test", context);
  });
});
