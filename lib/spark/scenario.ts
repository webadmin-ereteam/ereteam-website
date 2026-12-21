import type { SparkScenarioDeal } from "./types";

export type ScenarioAllocation = { year: number; amount: string };
export type ScenarioSelection = { id: string; allocations: ScenarioAllocation[] };
export type ScenarioDealPeriod = "all" | "undated" | number;
export type ScenarioDealSort = "date-asc" | "date-desc";

const closeYear = new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Europe/Istanbul" });
export function scenarioDealCloseYear(value?: string): number | null {
  const date = new Date(value ?? "");
  return Number.isFinite(date.getTime())
    ? Number(closeYear.format(date))
    : null;
}

export function scenarioDealList(deals: SparkScenarioDeal[], period: ScenarioDealPeriod, sort: ScenarioDealSort, search: string) {
  const query = search.trim().toLocaleLowerCase("tr-TR");
  return deals.filter((deal) => {
    const year = scenarioDealCloseYear(deal.date);
    return (period === "all" || (period === "undated" ? year === null : year === period))
      && `${deal.name} ${deal.owner ?? ""} ${deal.stage ?? ""}`.toLocaleLowerCase("tr-TR").includes(query);
  }).sort((left, right) => {
    const a = new Date(left.date ?? "").getTime();
    const b = new Date(right.date ?? "").getTime();
    // Undated rows always stay last, in either direction.
    if (Number.isFinite(a) !== Number.isFinite(b)) return Number.isFinite(a) ? -1 : 1;
    const difference = Number.isFinite(a) && Number.isFinite(b) ? (a - b) * (sort === "date-asc" ? 1 : -1) : 0;
    return difference || left.name.localeCompare(right.name, "tr") || left.id.localeCompare(right.id);
  });
}

const cents = (value: number) => Math.round(value * 100);
export const scenarioAvailable = (deal: SparkScenarioDeal) =>
  Math.max(0, cents(deal.amount) - cents(deal.committedAmount)) / 100;

export function splitScenarioAmount(amount: number): [number, number] {
  const total = cents(amount);
  const first = Math.floor(total / 2);
  return [first / 100, (total - first) / 100];
}

export function evaluateAllocation(deal: SparkScenarioDeal, allocations: ScenarioAllocation[], reportYear: number) {
  const available = scenarioAvailable(deal);
  const years = new Set<number>();
  let totalCents = 0;
  let hasAmount = false;
  let error = deal.sharedCommitment ? "Ortak fatura/order bağlantısını HubSpot’ta kontrol edin." : "";
  if (!error && (deal.amount <= 0 || available <= 0)) error = "Dağıtılabilecek ek tutar bulunmuyor.";
  const amounts = new Map<number, number>();
  for (const allocation of allocations) {
    if (!Number.isInteger(allocation.year) || allocation.year < reportYear || allocation.year > reportYear + 10 || years.has(allocation.year)) {
      error ||= "Her yıl yalnız bir kez seçilebilir; rapor yılı ve sonraki 10 yılı kullanın.";
    }
    years.add(allocation.year);
    if (!allocation.amount.trim()) continue;
    const value = Number(allocation.amount);
    if (!/^\d+(?:\.\d{1,2})?$/.test(allocation.amount.trim()) || !Number.isFinite(value) || !Number.isSafeInteger(cents(value))) {
      error ||= "Sıfır veya pozitif bir USD tutarı girin (en fazla 2 ondalık).";
      continue;
    }
    hasAmount = true;
    totalCents += cents(value);
    amounts.set(allocation.year, cents(value) / 100);
  }
  if (totalCents > cents(available)) error ||= "Yıllara dağıtılan toplam, dağıtılabilir tutarı aşıyor.";
  return { available, allocated: totalCents / 100, unallocated: Math.max(0, cents(available) - totalCents) / 100, hasAmount, error, amounts };
}

export function calculateScenario(deals: SparkScenarioDeal[], selections: ScenarioSelection[], year: number, baseline: number, target: number) {
  const byId = new Map(deals.map((deal) => [deal.id, deal]));
  const seen = new Set<string>();
  const byYear = new Map<number, number>();
  let invalid = 0;
  let pending = 0;
  let unallocatedCents = 0;
  for (const selection of selections) {
    if (seen.has(selection.id)) continue;
    seen.add(selection.id);
    const deal = byId.get(selection.id);
    if (!deal) { invalid++; continue; }
    const allocation = evaluateAllocation(deal, selection.allocations, year);
    if (allocation.error) { invalid++; continue; }
    if (!allocation.hasAmount) pending++;
    unallocatedCents += cents(allocation.unallocated);
    allocation.amounts.forEach((amount, allocatedYear) =>
      byYear.set(allocatedYear, (cents(byYear.get(allocatedYear) ?? 0) + cents(amount)) / 100));
  }
  const contribution = byYear.get(year) ?? 0;
  const total = (cents(baseline) + cents(contribution)) / 100;
  return {
    contribution, total, byYear, invalid, pending, unallocated: unallocatedCents / 100,
    coverage: target > 0 ? total / target * 100 : null,
    coverageChange: target > 0 ? contribution / target * 100 : null,
    remaining: target > 0 ? Math.max(0, cents(target) - cents(total)) / 100 : null,
    surplus: target > 0 ? Math.max(0, cents(total) - cents(target)) / 100 : null,
  };
}
