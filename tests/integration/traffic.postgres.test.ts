import { expect, it } from "vitest";

it.skipIf(!process.env.TEST_DATABASE_URL)("creates the aggregate table on recovery and atomically combines concurrent batches", async () => {
  const url = process.env.TEST_DATABASE_URL!;
  if (process.env.DATABASE_URL === url) throw new Error("Isolated test database required");
  process.env.DATABASE_URL = url;
  const { addUsage, readUsage, websiteDatabase } = await import("@/lib/operations/traffic");
  const pg = websiteDatabase()!;
  const sample = { area:"chat" as const, day:"2026-05-01", queries:1, bytes:200 };
  try {
    await addUsage([{ ...sample, day: "2026-04-30" }]);
    const before = await readUsage(new Date("2026-05-01"));
    const get = (rows: typeof before) => rows.find(r => r.day === sample.day && r.area === sample.area);
    await Promise.all(Array.from({ length:5 }, () => addUsage([sample,sample])));
    const latest = await readUsage(new Date("2026-05-01"));
    expect(get(latest)?.queries).toBe((get(before)?.queries || 0) + 10);
    expect(get(latest)?.bytes).toBe((get(before)?.bytes || 0) + 2000);
    expect(latest.some(r => r.day === "2026-04-30")).toBe(true);
  } finally {
    await pg.end();
  }
});
