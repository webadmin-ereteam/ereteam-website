import "server-only";

import { z } from "zod";
import { editableHygieneProperties } from "./hygiene";
import type { HygieneReason } from "./hygieneResults";
import {
  type fetchHubSpotPropertyCatalog, type HubSpotObject, type StageMap,
  hubspotDealState, isHubSpotOpenOrder, isIncludedInvoice, parseHubSpotAmount,
} from "./hubspot";
import { isReportingYear, istanbulParts, reportDateKey } from "./time";

export const objectTypes = {
  Deal: "deals",
  Invoice: "invoices",
  Order: "orders",
} as const;
export const dealOnlyProperties = new Set(["closedate", "hubspot_owner_id", "amount"]);
const reportYear = z.number().int().refine(year => {
  const current = istanbulParts(new Date()).year;
  return year === current || year === current + 1;
});
export const updateSchema = z.object({
  reportYear,
  records: z.array(z.object({
    objectType: z.enum(["Deal", "Invoice", "Order"]),
    id: z.string().regex(/^\d+$/).max(30),
    expectedDate: z.string().max(60).nullable().optional(),
    expectedStatus: z.string().max(200).nullable().optional(),
  })).min(1).max(50).refine(records =>
    new Set(records.map(record => record.objectType + record.id)).size === records.length),
  property: z.enum(editableHygieneProperties),
  values: z.array(z.string().trim().min(1).max(200)).min(1).max(20),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
});
export const associationSchema = z.object({
  reportYear,
  invoiceId: z.string().regex(/^\d+$/).max(30),
  dealId: z.string().regex(/^\d+$/).max(30),
});

export function editableCatalog(catalog: Awaited<ReturnType<typeof fetchHubSpotPropertyCatalog>>, objectType: keyof typeof objectTypes, owners = new Map<string, string>()) {
  return Object.fromEntries(editableHygieneProperties
    .filter((name) => objectType === "Deal" || !dealOnlyProperties.has(name))
    .filter((name) => objectType === "Invoice" || name !== "hs_invoice_status")
    .map((name) => {
      const property = catalog.find((item) => item.name === name);
      return [name, {
        label: name === "closedate" ? "Kapanış tarihi" : name === "hubspot_owner_id" ? "Owner" : name === "amount" ? "Tutar" : property?.label ?? name,
        kind: name === "closedate" ? "date" : name === "amount" ? "number" : "enum",
        multiple: property?.fieldType === "checkbox",
        options: name === "hubspot_owner_id"
          ? Array.from(owners, ([value, label]) => ({ label, value })).sort((a, b) => a.label.localeCompare(b.label, "tr-TR"))
          : property?.options
          ?.filter((option) => !option.hidden)
          .filter((option) => name !== "hs_invoice_status" || option.value === "paid")
          .map(({ label, value }) => ({ label, value })) ?? [],
      }];
    }));
}

type Update = z.infer<typeof updateSchema>;
type RecordRef = Update["records"][number];
export type Outcome = Pick<RecordRef, "objectType" | "id">;

export function conflictReason(change: Update, record: RecordRef, row: HubSpotObject, stages: StageMap, cancelled?: string): HygieneReason | null {
  const p = row.properties;
  const { property, reportYear: year } = change;
  if (record.objectType === "Invoice") {
    if (!cancelled || !isIncludedInvoice(row, cancelled)) return "excludedInvoice";
    if (!isReportingYear(p.hs_invoice_date, year)) return "year";
    if (property === "hs_invoice_status") {
      if (p.hs_invoice_status === "paid") return "alreadyPaid";
      return (p.hs_invoice_status ?? null) === record.expectedStatus ? null : "invoiceStatus";
    }
  } else if (record.objectType === "Order") {
    if (!isHubSpotOpenOrder(row, stages)) return "inactiveOrder";
    if (!isReportingYear(p.hs_processed_date, year)) return "year";
  } else {
    if (hubspotDealState(row, stages) !== "open"
      || (p.hs_is_closed !== "false" && stages.get(p.dealstage ?? "")?.isClosed !== false)) return "inactiveDeal";
    if (property === "closedate" && !p.closedate) return record.expectedDate === null ? null : "date";
    if (!isReportingYear(p.closedate, year)) return "year";
    if (property === "closedate") {
      const sameOverdueDate = record.expectedDate && Date.parse(p.closedate!) === Date.parse(record.expectedDate)
        && reportDateKey(new Date(p.closedate!)) < reportDateKey(new Date());
      return sameOverdueDate ? null : "date";
    }
    if (property === "amount") {
      if (p.deal_currency_code !== change.currency) return "currency";
      const empty = parseHubSpotAmount(p.amount, "amount") === 0
        && parseHubSpotAmount(p.amount_in_home_currency, "amount_in_home_currency") === 0;
      return empty ? null : "amount";
    }
  }
  return (p[property] ?? "").split(";").some(value => value.trim()) ? "changed" : null;
}

export function matchesWrittenValue(change: Update, row: HubSpotObject, value: string, multiple: boolean) {
  const actual = row.properties[change.property];
  if (change.property === "amount") {
    return row.properties.deal_currency_code === change.currency && !!actual?.trim() && Number(actual) === Number(value);
  }
  if (change.property === "closedate") {
    return (actual && /^\d+$/.test(actual) ? Number(actual) : Date.parse(actual ?? "")) === Date.parse(value);
  }
  if (!multiple) return actual === value;
  const tokens = new Set((actual ?? "").split(";").map(item => item.trim()).filter(Boolean));
  const expected = new Set(change.values);
  return tokens.size === expected.size && [...expected].every(item => tokens.has(item));
}

export const eligibilityFields = {
  Deal: ["closedate", "dealstage", "hs_is_closed", "hs_is_closed_won"],
  Order: ["hs_processed_date", "hs_pipeline_stage"],
  Invoice: ["hs_invoice_date", "status"],
};
