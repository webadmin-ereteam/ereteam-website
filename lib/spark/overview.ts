import type { SparkBreakdownEntry, SparkData, SparkRecord } from "./types";

export const countryGroup = (value?: string) => {
  const normalized = value?.trim().toLocaleLowerCase("tr-TR");
  if (["turkiye", "türkiye", "turkey", "tr"].includes(normalized ?? "")) return "Turkiye";
  if (["usa", "us", "abd", "united states", "united states of america"].includes(normalized ?? "")) return "USA";
  return value;
};
export const domainGroup = (value?: string) => {
  if (value === "Data, Cloud & AI (DC&AI)") return "dcai";
  if (value === "Enterprise Planning (EP)") return "ep";
  if (value === "Intelligent MarTech (IM)") return "im";
  return undefined;
};
const revenueGroup = (value?: string) => {
  if (!value || value === "Belirtilmemiş") return undefined;
  return ["license", "sns"].includes(value.trim().toLocaleLowerCase("en-US")) ? "license" : "service";
};
export const recordKey = (row: SparkRecord) => `${row.objectType ?? ""}:${row.id}`;
export type OverviewCountry = "all" | "Turkiye" | "USA";
export type OverviewDomain = "all" | "dcai" | "ep" | "im";
export type OverviewRevenue = "all" | "license" | "service";
const breakdownValuesByRecord = (entries: SparkBreakdownEntry[]) => {
  const result = new Map<string, Set<string>>();
  entries.forEach((entry) => {
    [...entry.invoices, ...entry.orders, ...entry.deals].forEach((row) => {
      const key = recordKey(row);
      const values = result.get(key) ?? new Set<string>();
      values.add(entry.key);
      result.set(key, values);
    });
  });
  return result;
};

export function overviewFilters(
  data: SparkData,
  overviewCountry: OverviewCountry,
  overviewDomain: OverviewDomain,
  overviewRevenue: OverviewRevenue,
) {
  const countryEntries = data.revenueBreakdowns.find((breakdown) => breakdown.key === "country")?.entries ?? [];
  const countryByRecord = new Map(countryEntries.flatMap((entry) =>
    [...entry.invoices, ...entry.orders, ...entry.deals].map((row) => [recordKey(row), countryGroup(entry.key)] as const),
  ));
  const domainByRecord = breakdownValuesByRecord(data.revenueBreakdowns.find((breakdown) => breakdown.key === "domain")?.entries ?? []);
  const revenueByRecord = breakdownValuesByRecord(data.revenueBreakdowns.find((breakdown) => breakdown.key === "revenueType")?.entries ?? []);
  const overviewUnfiltered = overviewCountry === "all" && overviewDomain === "all" && overviewRevenue === "all";
  const matchesOverviewFilters = (row: SparkRecord) => {
    const key = recordKey(row);
    const countryMatches = overviewCountry === "all" || (countryGroup(row.country) ?? countryByRecord.get(key)) === overviewCountry;
    const domainValues = row.domain ? [row.domain] : Array.from(domainByRecord.get(key) ?? []);
    const domainMatches = overviewDomain === "all" || domainValues.some((value) => domainGroup(value) === overviewDomain);
    const revenueValues = row.revenueTypes?.length ? row.revenueTypes : Array.from(revenueByRecord.get(key) ?? []);
    const revenueMatches = overviewRevenue === "all" || revenueValues.some((value) => revenueGroup(value) === overviewRevenue);
    return countryMatches && domainMatches && revenueMatches;
  };
  return { countryByRecord, overviewUnfiltered, matchesOverviewFilters };
}
