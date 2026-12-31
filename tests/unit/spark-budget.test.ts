import { afterEach, expect, it, vi } from "vitest";
import { applyAnnualTarget, fetchAnnualTarget } from "@/lib/spark/budget";
import type { SparkSnapshot } from "@/lib/spark/types";

afterEach(() => vi.unstubAllEnvs());
it("uses the approved company total without inventing or adding component budgets", async () => {
  vi.stubEnv("SPARK_ANNUAL_TARGET_2027", "5000000");
  vi.stubEnv("SPARK_LICENSE_TARGET_2027", "999");
  vi.stubEnv("SPARK_SERVICE_TARGET_2027", "999");
  vi.stubEnv("SPARK_LICENSE_TARGET_2026", "1846145");
  vi.stubEnv("SPARK_SERVICE_TARGET_2026", "4029926");
  expect(await fetchAnnualTarget(2027)).toBe(5000000);
  expect(await fetchAnnualTarget(2026)).toBe(5876071);
});
it("projects only target configuration onto mutable snapshots and keeps archives frozen", () => {
  vi.stubEnv("SPARK_ANNUAL_TARGET_2027", "5000000");
  const snapshot = { data: { reportDate: "2027-01-01", generatedAt: "2026-12-08T12:00:00Z", target: 0, ytdInvoice: 100 }, sourceState: { hubspot: { ok: true }, budget: { ok: false } } } as SparkSnapshot;
  const adjusted = applyAnnualTarget(snapshot, new Date("2026-12-31T12:00:00Z"));
  expect(adjusted.data).toEqual({ ...snapshot.data, target: 5000000 });
  expect(adjusted.sourceState.budget).toEqual({ ok: true });
  expect(snapshot.data.target).toBe(0);
  expect(applyAnnualTarget(snapshot, new Date("2028-01-01T12:00:00Z"))).toBe(snapshot);
});
it.each(["", "invalid", "-1", "Infinity"])("rejects invalid explicit target %s instead of using a guessed fallback", async (value) => {
  vi.stubEnv("SPARK_ANNUAL_TARGET_2027", value);
  await expect(fetchAnnualTarget(2027)).rejects.toThrow();
});
