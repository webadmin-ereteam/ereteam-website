export const editableHygieneProperties = [
  "country", "vendor_name", "revenue_type", "ereteam_domain", "hs_invoice_status",
  "closedate", "hubspot_owner_id", "amount",
] as const;

export type HygieneProperty = typeof editableHygieneProperties[number];
export type HygieneResolution = HygieneProperty | "invoice-without-deal";

export const hygieneIssueProperties: Record<string, HygieneProperty> = {
  "Ülke eksik": "country",
  "Vendor eksik": "vendor_name",
  "Revenue type eksik": "revenue_type",
  "Ereteam domain eksik": "ereteam_domain",
  "Invoice status Paid değil": "hs_invoice_status",
  "Close date'i geçmiş": "closedate",
  "Close date eksik": "closedate",
  "Owner eksik": "hubspot_owner_id",
  "Tutar eksik": "amount",
};

export const resolvedHygieneGroups = (resolution: HygieneResolution): string[] => {
  if (resolution === "closedate") return ["overdue", "noCloseDate"];
  if (resolution === "hubspot_owner_id") return ["noOwner"];
  if (resolution === "amount") return ["noAmount"];
  if (resolution === "hs_invoice_status") return ["invoice-status-not-paid"];
  if (resolution === "invoice-without-deal") return [resolution];
  return [`missing-${resolution}`];
};
