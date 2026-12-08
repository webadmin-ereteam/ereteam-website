import { describe, expect, it } from "vitest";
import { calculateScenario, evaluateAllocation, scenarioAvailable, splitScenarioAmount, scenarioDealCloseYear, scenarioDealList } from "@/lib/spark/scenario";
import type { SparkScenarioDeal } from "@/lib/spark/types";

const deal: SparkScenarioDeal = { id: "a", name: "Çok yıllı proje", amount: 300000, committedAmount: 50000, sharedCommitment: false, url: "https://example.com" };

describe("pipeline win scenarios", () => {
  it("adds only the reporting-year allocation to guaranteed revenue, without weighted pipeline", () => {
    const result = calculateScenario([{ ...deal, weightedAmount: 120000 }], [{ id: "a", allocations: [{ year: 2027, amount: "100000" }, { year: 2028, amount: "150000" }] }], 2027, 2000000, 4000000);
    expect(result).toMatchObject({ contribution: 100000, total: 2100000, coverage: 52.5, coverageChange: 2.5, remaining: 1900000, invalid: 0, pending: 0, unallocated: 0 });
    expect(result.byYear.get(2028)).toBe(150000);
  });

  it("leaves unknown distributions out and allows partially allocated plans", () => {
    const empty = calculateScenario([deal], [{ id: "a", allocations: [{ year: 2027, amount: "" }] }], 2027, 50, 100);
    expect(empty).toMatchObject({ contribution: 0, total: 50, pending: 1, unallocated: 250000 });
    const partial = calculateScenario([deal], [{ id: "a", allocations: [{ year: 2027, amount: "1000" }] }], 2027, 50, 100);
    expect(partial).toMatchObject({ contribution: 1000, total: 1050, remaining: 0, surplus: 950, unallocated: 249000 });
  });

  it("rejects the whole deal when allocations exceed its unbooked balance", () => {
    const result = calculateScenario([deal], [{ id: "a", allocations: [{ year: 2027, amount: "200000" }, { year: 2028, amount: "100000" }] }], 2027, 500, 1000);
    expect(result).toMatchObject({ contribution: 0, total: 500, invalid: 1 });
    expect(result.byYear.size).toBe(0);
  });

  it.each(["-1", "Infinity", "NaN", "1e5", "1,000", "1.001", "invalid"])("rejects invalid allocation %s", (amount) => {
    expect(evaluateAllocation(deal, [{ year: 2027, amount }], 2027).error).toBeTruthy();
  });

  it("rejects shared financial associations, duplicate years, past years and unavailable deals", () => {
    expect(evaluateAllocation({ ...deal, sharedCommitment: true }, [{ year: 2027, amount: "1" }], 2027).error).toBeTruthy();
    expect(evaluateAllocation(deal, [{ year: 2027, amount: "1" }, { year: 2027, amount: "2" }], 2027).error).toBeTruthy();
    expect(evaluateAllocation(deal, [{ year: 2026, amount: "1" }], 2027).error).toBeTruthy();
    expect(calculateScenario([], [{ id: "a", allocations: [{ year: 2027, amount: "1" }] }], 2027, 50, 0)).toMatchObject({ total: 50, invalid: 1, coverage: null, coverageChange: null, remaining: null });
  });

  it("deduplicates selections and handles cents without rejecting a complete allocation", () => {
    const tiny = { ...deal, amount: .3, committedAmount: 0 };
    const selection = { id: "a", allocations: [{ year: 2027, amount: "0.10" }, { year: 2028, amount: "0.20" }] };
    expect(calculateScenario([tiny], [selection, selection], 2027, .2, 1)).toMatchObject({ contribution: .1, total: .3, invalid: 0, unallocated: 0 });
    expect(scenarioAvailable({ ...deal, committedAmount: 400000 })).toBe(0);
  });

  it("revalidates a draft when a refreshed deal has less remaining value", () => {
    const selection = { id: "a", allocations: [{ year: 2027, amount: "100000" }] };
    expect(calculateScenario([deal], [selection], 2027, 0, 0).contribution).toBe(100000);
    expect(calculateScenario([{ ...deal, committedAmount: 250000 }], [selection], 2027, 0, 0)).toMatchObject({ contribution: 0, invalid: 1 });
  });
});

it("splits even and odd cents without binary rounding drift", () => {
  expect(splitScenarioAmount(.58)).toEqual([.29, .29]);
  expect(splitScenarioAmount(100.03)).toEqual([50.01, 50.02]);
});


it("filters deal close years at the Istanbul boundary and combines search", () => {
  const rows = [
    { ...deal, id: "december", date: "2026-12-31T20:59:59Z", name: "Veri Projesi" },
    { ...deal, id: "january", date: "2026-12-31T21:00:00Z", name: "Veri Yenileme" },
    { ...deal, id: "undated", date: undefined },
    { ...deal, id: "invalid", date: "invalid" },
  ];
  expect(scenarioDealCloseYear(rows[1].date)).toBe(2027);
  expect(scenarioDealList(rows, 2026, "date-asc", "VERİ").map(row => row.id)).toEqual(["december"]);
  expect(scenarioDealList(rows, 2027, "date-asc", "yenileme").map(row => row.id)).toEqual(["january"]);
  expect(scenarioDealList(rows, "undated", "date-asc", "").map(row => row.id).sort()).toEqual(["invalid", "undated"]);
});

it("sorts both ways without mutating source rows and always keeps missing dates last", () => {
  const rows = [
    { ...deal, id: "missing", date: undefined, name: "Tarihsiz" },
    { ...deal, id: "late", date: "2026-12-10" },
    { ...deal, id: "early", date: "2026-01-10" },
  ];
  expect(scenarioDealList(rows, "all", "date-asc", "").map(row => row.id)).toEqual(["early", "late", "missing"]);
  expect(scenarioDealList(rows, "all", "date-desc", "").map(row => row.id)).toEqual(["late", "early", "missing"]);
  expect(rows.map(row => row.id)).toEqual(["missing", "late", "early"]);
});
