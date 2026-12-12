import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { collectSparkReports } from "@/lib/spark/collector";
import { readBackup, saveBackup } from "@/lib/spark/backup";
import { GET } from "@/app/api/cron/spark/route";
import { getBackupReport, runSparkSchedule } from "@/lib/spark/cache";

const m = vi.hoisted(() => ({
  Missing: class extends Error {}, head: vi.fn(), get: vi.fn(), put: vi.fn(), query: vi.fn(), release: vi.fn(), tx: vi.fn(), read: vi.fn(), fetch: vi.fn(),
}));
vi.mock("@vercel/blob", () => ({ BlobNotFoundError: m.Missing, head: m.head, get: m.get, put: m.put }));
vi.mock("@/lib/presales/db", () => ({
  prisma: { $queryRaw: m.query, $executeRaw: m.release, $transaction: m.tx, sparkDashboardSnapshot: { findMany: m.read } },
}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn, revalidateTag: vi.fn() }));
vi.mock("@/lib/spark/hubspot", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/spark/hubspot")>(), fetchHubSpotData: m.fetch,
}));

let bytes: Buffer | undefined;
let version: number;
beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-01T00:13:00Z"));
  vi.stubEnv("SPARK_BACKUP_KEY", "cd".repeat(32));
  vi.stubEnv("CRON_SECRET", "test-only");
  m.fetch.mockResolvedValue({
    deals: [], orders: [], invoices: [{ id: "test", properties: { invoice_name: "Confidential test",
      hs_invoice_date: "2026-12-31T20:55:00Z", hs_amount_billed_in_company_currency: "42" } }],
    dealStages: new Map(), orderStages: new Map(), ownerMap: new Map(), invoiceDeals: new Map([["test", []]]),
    orderDeals: new Map(), invoiceCancelledValue: "cancelled",
  });
  bytes = undefined;
  version = 0;
  m.head.mockImplementation(async () => {
    if (!bytes) throw new m.Missing();
    return { etag: String(version), size: bytes.length };
  });
  m.get.mockImplementation(async (_, opts) => {
    expect(opts).toMatchObject({ access: "private", useCache: false });
    return bytes ? { statusCode: 200, blob: { etag: `"${version}"`, size: bytes.length },
      stream: new Response(new Uint8Array(bytes)).body } : null;
  });
  m.put.mockImplementation(async (_, body, opts) => {
    expect(opts).toMatchObject({ access: "private", addRandomSuffix: false });
    if (version) expect(opts.ifMatch).toBe(String(version));
    else expect(opts.allowOverwrite).toBe(false);
    bytes = Buffer.from(body);
    version++;
  });
  m.query.mockRejectedValue(new Error("Neon offline"));
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

it("requires cron authorization and writes one verified private report while Neon is offline", async () => {
  const url = "https://example.test/api/cron/spark";
  expect((await GET(new NextRequest(url))).status).toBe(401);
  expect(m.fetch).not.toHaveBeenCalled();
  const response = await GET(new NextRequest(url, { headers: { authorization: "Bearer test-only" } }));
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ ok: true, backup: true, database: false });
  expect(m.fetch).toHaveBeenCalledTimes(1);
  expect(m.put).toHaveBeenCalledTimes(1);
  expect(m.tx).not.toHaveBeenCalled();
  expect(bytes!.includes("Confidential test")).toBe(false);
  expect(await getBackupReport(2026)).toMatchObject({
    availableYears: [2026, 2027, 2028], snapshot: { data: { ytdInvoice: 42 } },
  });
  expect(await getBackupReport(2025)).toBeNull();
  const encrypted = Buffer.from(bytes!);
  bytes![16] ^= 1;
  await expect(readBackup()).rejects.toThrow();
  bytes = encrypted;
  vi.stubEnv("SPARK_BACKUP_KEY", "ab".repeat(32));
  await expect(readBackup()).rejects.toThrow();
});
it("rejects stale writes, protects the latest copy and verifies its integrity", async () => {
  const first = await collectSparkReports();
  const second = await collectSparkReports(new Date("2027-01-02T10:00:00Z"));
  await saveBackup(first);
  await saveBackup(second);
  const actual = await saveBackup(first);
  expect(actual.current.data.generatedAt).toBe(second.current.data.generatedAt);
  expect(m.put).toHaveBeenCalledTimes(2);
  expect(m.put.mock.calls[1][0]).toBe(m.put.mock.calls[0][0]);
  expect(m.put.mock.calls[1][2].ifMatch).toBe("1");
  await expect(saveBackup({ ...second, planning: second.current })).rejects.toThrow();
});
it("never reports success if neither storage destination accepted the report", async () => {
  m.put.mockRejectedValue(new Error("storage rejected"));
  await expect(runSparkSchedule()).rejects.toThrow(/kaydedilemedi/);
});
it("restores the last good report if HubSpot is down at database recovery", async () => {
  await runSparkSchedule();
  m.fetch.mockRejectedValue(new Error("source unavailable"));
  m.query.mockResolvedValueOnce([{ id: "refresh-lease" }]).mockResolvedValue([]);
  const upsert = vi.fn();
  m.tx.mockImplementation(fn => fn({ $queryRaw: vi.fn(), sparkDashboardSnapshot: { findUnique: vi.fn(), upsert } }));
  m.read.mockResolvedValue(["current", "year:2027", "year:2028", "year:2026"].map(id => ({ id, generatedAt: new Date() })));
  await expect(runSparkSchedule()).rejects.toThrow("source unavailable");
  expect(upsert.mock.calls.map(([args]) => args.where.id)).toEqual(["current", "year:2027", "year:2028", "year:2026"]);
  expect(m.read.mock.calls[0][0].select).toEqual({ id: true, generatedAt: true });
  expect(m.release).toHaveBeenCalledTimes(1);
  expect(m.put).toHaveBeenCalledTimes(1);
});
