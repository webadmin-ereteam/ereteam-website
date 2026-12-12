import type { SparkMonthPerformance, SparkRecord } from "./types";

export function refreshConfirmed(previous: string, expected: string, displayed: string) {
  return Date.parse(expected) > Date.parse(previous) && Date.parse(displayed) >= Date.parse(expected);
}

export function summarizePastMonths(months: SparkMonthPerformance[]) {
  return {
    label: months.length > 1 ? [months[0].label, months.at(-1)?.label].join(" – ") : months[0]?.label ?? "",
    invoices: months.flatMap((item) => item.invoices),
    orders: months.flatMap((item) => item.orders),
    deals: months.flatMap((item) => item.deals),
    weightedPipeline: months.reduce((amount, item) => amount + item.weightedPipeline, 0),
  };
}

type Reference = Pick<SparkRecord, "objectType" | "id">;
type HygieneResponse = { updated?: Reference[]; conflicts?: Reference[]; failed?: Reference[] };

export function hygieneOutcome(records: SparkRecord[], result: HygieneResponse) {
  const matches = (refs: Reference[] | undefined, record: SparkRecord) =>
    refs?.some((item) => item.objectType === record.objectType && item.id === record.id);
  const updated: SparkRecord[] = [];
  const conflicts: SparkRecord[] = [];
  const failed: SparkRecord[] = [];
  for (const record of records) {
    if (matches(result.conflicts, record)) conflicts.push(record);
    else if (matches(result.failed, record) || !matches(result.updated, record)) failed.push(record);
    else updated.push(record);
  }
  const describe = (label: string, rows: SparkRecord[]) =>
    rows.length ? [label, "(" + rows.length + ")", rows.map((row) => row.name).join(", ")].join(" ") : "";
  const message = [
    describe("Güncellendi", updated),
    describe("HubSpot’ta değişmiş, raporu yenileyin", conflicts),
    describe("Güncelleme doğrulanamadı", failed),
  ].filter(Boolean).join("\n");
  return { updated, conflicts, failed, message };
}
