import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ query: vi.fn(), release: vi.fn(), tx: vi.fn(), read: vi.fn(), collect: vi.fn(), invalidate: vi.fn(), write: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ prisma: { $queryRaw: m.query, $executeRaw: m.release, $transaction: m.tx, sparkDashboardSnapshot: { findUnique: m.read } } }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn, revalidateTag: m.invalidate }));
vi.mock("@/lib/spark/collector", () => ({ collectSparkReports: m.collect }));
import { refreshSparkData } from "@/lib/spark/cache";
const current = { data: { reportDate: "2026-11-12", generatedAt: "2026-11-12T13:00:00Z" }, sourceState: {} };
const planning = { data: { reportDate: "2027-01-01", generatedAt: "2026-11-12T13:00:00Z" }, sourceState: {} };
afterEach(() => { vi.useRealTimers(); });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(current.data.generatedAt));
  vi.resetAllMocks(); m.query.mockResolvedValue([{ id: "refresh-lease" }]);
  m.collect.mockResolvedValue({ current, planning, history: [] }); m.read.mockResolvedValue({ payload: current });
  m.tx.mockImplementation(async fn => fn({ $queryRaw: vi.fn(), sparkDashboardSnapshot: { findUnique: vi.fn().mockResolvedValue(null), upsert: m.write } }));
});
it("does not collect when another instance owns the lease", async () => {
  m.query.mockResolvedValue([]); await expect(refreshSparkData()).rejects.toThrow(/zaten sürüyor/);
  expect(m.collect).not.toHaveBeenCalled(); expect(m.release).not.toHaveBeenCalled();
});
it("releases only the acquired lease token after a source failure", async () => {
  m.collect.mockRejectedValue(new Error("source unavailable"));
  await expect(refreshSparkData()).rejects.toThrow("source unavailable");
  expect(m.release).toHaveBeenCalledTimes(1);
  const [sql, token] = m.release.mock.calls[0]; expect(sql.join("?")).toContain('"payload"->>\'token\''); expect(token).toEqual(expect.any(String));
  expect(m.write).not.toHaveBeenCalled();
});
it("atomically writes only current and next year and releases the lease", async () => {
  await expect(refreshSparkData()).resolves.toEqual(current);
  expect(m.write.mock.calls.map(call => call[0].where.id)).toEqual(["current", "year:2026", "year:2027"]);
  expect(m.invalidate).toHaveBeenCalled(); expect(m.release).toHaveBeenCalledTimes(1);
});
it("also releases the lease after a snapshot transaction fails", async () => {
  m.tx.mockRejectedValue(new Error("transaction failed")); await expect(refreshSparkData()).rejects.toThrow("transaction failed");
  expect(m.release).toHaveBeenCalledTimes(1); expect(m.invalidate).not.toHaveBeenCalled();
});

it("reads only the selected payload and excludes corrupt or mismatched year aliases", async () => {
  m.query.mockResolvedValue([
    { id: "current", date: "2026-12-12" }, { id: "year:2026", date: "2026-12-12" },
    { id: "year:2027", date: "2027-01-01" }, { id: "year:2024", date: null },
    { id: "year:2023", date: "2025-01-01" }, { id: "year:2022", date: "unknown" },
  ]);
  m.read.mockResolvedValue({ payload: planning });
  const { getSparkReport } = await import("@/lib/spark/cache");
  const now = new Date("2026-12-31T21:01:00Z");
  expect(await getSparkReport(undefined, now)).toMatchObject({
    availableYears: [2026, 2027], year: 2027, liveYear: 2027, snapshot: planning,
  });
  expect(m.read).toHaveBeenCalledTimes(1);
  expect(m.read.mock.calls[0][0].where.id).toBe("year:2027");
  expect(await getSparkReport(2024, now)).toBeNull();
  expect(m.read).toHaveBeenCalledTimes(1);
  expect(m.collect).not.toHaveBeenCalled();
});
it("does not echo the JSON through upserts or read the just-saved report again", async () => {
  await refreshSparkData();
  expect(m.read).not.toHaveBeenCalled();
  for (const [params] of m.write.mock.calls) expect(params.select).toEqual({ id: true });
});
it("still returns a newer report that won a concurrent refresh", async () => {
  const newer = { data: { ...current.data, generatedAt: "2026-11-12T14:00:00Z" } };
  m.tx.mockImplementationOnce(async fn => fn({ $queryRaw: vi.fn(), sparkDashboardSnapshot: {
    findUnique: vi.fn().mockResolvedValue({ generatedAt: new Date(newer.data.generatedAt) }), upsert: m.write,
  } }));
  m.read.mockResolvedValue({ payload: newer });
  expect(await refreshSparkData()).toEqual(newer);
  expect(m.write).not.toHaveBeenCalled();
});

it("checks freshness only when the Istanbul refresh window changes", async () => {
  const { latestDueRefresh } = await import("@/lib/spark/time");
  const due = (date: string) => new Date(latestDueRefresh(Date.parse(date))).toISOString();
  expect(due("2026-12-31T21:10:00Z")).toBe("2026-12-31T11:00:00.000Z");
  expect(due("2026-12-31T21:15:00Z")).toBe("2026-12-31T21:00:00.000Z");
  expect(due("2027-01-01T00:10:00Z")).toBe("2026-12-31T21:00:00.000Z");
  expect(due("2027-01-01T00:15:00Z")).toBe("2027-01-01T00:00:00.000Z");
  expect(due("2027-01-02T06:14:59Z")).toBe("2027-01-01T11:00:00.000Z");
  expect(due("2027-01-02T06:15:00Z")).toBe("2027-01-02T06:00:00.000Z");
  expect(due("2027-01-02T11:14:59Z")).toBe("2027-01-02T06:00:00.000Z");
  expect(due("2027-01-02T11:15:00Z")).toBe("2027-01-02T11:00:00.000Z");
});
