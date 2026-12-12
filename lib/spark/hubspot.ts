import type { SparkRecord } from "./types";

export type HubSpotObject = { id: string; properties: Record<string, string | undefined> };
export type HubSpotProperty = {
  name: string;
  label: string;
  type?: string;
  fieldType?: string;
  modificationMetadata?: { readOnlyValue?: boolean };
  options?: Array<{ label: string; value: string; hidden?: boolean }>;
};
export type StageMap = Map<string, {
  label: string;
  probability: number;
  isClosed?: boolean;
  displayOrder: number;
  pipelineLabel: string;
}>;

const PORTAL_ID = "147286586";
const API_VERSION = "2026-09";

// The date-based Deals reference uses its canonical object type ID.
const objectPath = (objectType: string) =>
  `/crm/objects/${API_VERSION}/${objectType === "deals" ? "0-3" : objectType}`;

function token() {
  const value = process.env.HUBSPOT_ACCESS_TOKEN;
  if (!value) throw new Error("HUBSPOT_ACCESS_TOKEN tanımlı değil");
  return value;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(`https://api.hubapi.com${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token()}`,
        "Content-Type": "application/json",
        ...init?.headers,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (response.ok) return response.status === 204 ? undefined as T : response.json() as Promise<T>;
    // A timed-out or partially applied write must be reconciled by a read,
    // never replayed without a fresh eligibility check.
    const readOnly = !init?.method || path.endsWith("/batch/read");
    const retryable = readOnly && (response.status === 429 || response.status >= 500);
    if (!retryable || attempt === 2) throw new Error(`HubSpot ${path}: ${response.status}`);
    const retryAfter = Number(response.headers.get("retry-after"));
    const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1_000 : 500 * 2 ** attempt;
    await new Promise((resolve) => setTimeout(resolve, Math.min(delay, 5_000)));
  }
  throw new Error(`HubSpot ${path}: istek tamamlanamadı`);
}

function batchResults<T>(result: { results: T[]; errors?: Array<{ category?: string; status?: string; message?: string; context?: Record<string, string[]> }>; numErrors?: number }, context: string) {
  if (!Array.isArray(result.results) || result.errors?.length || (result.numErrors ?? 0) > 0) {
    const categories = [...new Set((result.errors ?? []).map((error) => `${error.category || error.status || "unknown"}: ${error.message?.slice(0, 160) ?? ""} [${Object.keys(error.context ?? {}).join(",")}]`))].slice(0, 2).join(", ");
    throw new Error(`HubSpot toplu işlemi eksik veya hatalı sonuçlandı (${context}; ${result.numErrors ?? result.errors?.length ?? 0} hata${categories ? `; ${categories}` : ""}). Bazı kayıtlar işlenmiş olabilir; veriyi yenileyip kontrol edin.`);
  }
  return result.results;
}

export async function fetchHubSpotObjects(objectType: string, properties: string[]) {
  const rows: HubSpotObject[] = [];
  let after: string | undefined;
  do {
    const params = new URLSearchParams({ limit: "100", properties: properties.join(",") });
    if (after) params.set("after", after);
    const page = await request<{ results: HubSpotObject[]; paging?: { next?: { after: string } } }>(
      `${objectPath(objectType)}?${params}`
    );
    rows.push(...page.results);
    after = page.paging?.next?.after;
  } while (after);
  return rows;
}

export async function fetchHubSpotObjectsByIds(objectType: string, ids: string[], properties: string[]) {
  const rows: HubSpotObject[] = [];
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  for (let index = 0; index < uniqueIds.length; index += 100) {
    const inputs = uniqueIds.slice(index, index + 100).map((id) => ({ id }));
    const result = await request<{ results: HubSpotObject[] }>(
      `${objectPath(objectType)}/batch/read`,
      { method: "POST", body: JSON.stringify({ properties, inputs }) },
    );
    rows.push(...batchResults(result, `${objectType} batch read`));
  }
  return rows;
}

export async function fetchHubSpotPropertyCatalog(objectType: string) {
  const result = await request<{ results: HubSpotProperty[] }>(
    `/crm/properties/${API_VERSION}/${objectType}?archived=false`,
  );
  return result.results;
}

export async function updateHubSpotObjectProperties(
  objectType: "deals" | "invoices" | "orders",
  id: string,
  properties: Record<string, string>,
) {
  return request<HubSpotObject>(
    `${objectPath(objectType)}/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify({ properties }) },
  );
}

export async function updateHubSpotObjectPropertiesBatch(
  objectType: "deals" | "invoices" | "orders",
  records: Array<{ id: string; properties: Record<string, string> }>,
) {
  const results: HubSpotObject[] = [];
  // HubSpot's Invoice batch endpoint returns intermittent 500s for larger payloads.
  for (let index = 0; index < records.length; index += 10) {
    const result = await request<{ results: HubSpotObject[] }>(
      `${objectPath(objectType)}/batch/update`,
      { method: "POST", body: JSON.stringify({ inputs: records.slice(index, index + 10) }) },
    );
    const updated = batchResults(result, `${objectType} batch update`);
    const updatedIds = new Set(updated.map((row) => row.id));
    if (records.slice(index, index + 10).some((row) => !updatedIds.has(row.id))) {
      throw new Error("HubSpot tüm kayıtların güncellendiğini doğrulamadı. Bazı kayıtlar işlenmiş olabilir; veriyi yenileyip kontrol edin.");
    }
    results.push(...updated);
  }
  return results;
}

export async function fetchHubSpotStages(objectType: "deals" | "orders") {
  const result = await request<{ results: Array<{
    label: string;
    stages: Array<{
      id: string;
      label: string;
      displayOrder: number;
      metadata?: { probability?: string; isClosed?: string };
    }>;
  }> }>(
    `/crm/pipelines/${API_VERSION}/${objectType}`
  );
  const map: StageMap = new Map();
  for (const pipeline of result.results) {
    for (const stage of pipeline.stages) {
      map.set(stage.id, {
        label: stage.label,
        probability: Number(stage.metadata?.probability ?? 0),
        isClosed: stage.metadata?.isClosed == null ? undefined : stage.metadata.isClosed === "true",
        displayOrder: stage.displayOrder,
        pipelineLabel: pipeline.label,
      });
    }
  }
  return map;
}

export async function fetchHubSpotOwners() {
  const owners: Array<{ id: string; firstName?: string; lastName?: string; email?: string }> = [];
  let after: string | undefined;
  do {
    const params = new URLSearchParams({ limit: "500", archived: "false" });
    if (after) params.set("after", after);
    const result = await request<{
      results: Array<{ id: string; firstName?: string; lastName?: string; email?: string }>;
      paging?: { next?: { after: string } };
    }>(`/crm/owners/${API_VERSION}?${params}`);
    owners.push(...result.results);
    after = result.paging?.next?.after;
  } while (after);
  return new Map(owners.map((owner) => [owner.id, `${owner.firstName ?? ""} ${owner.lastName ?? ""}`.trim() || owner.email || owner.id]));
}

export async function fetchHubSpotAssociations(
  from: "deals" | "invoices" | "orders",
  ids: string[],
  to: "deals" | "companies" = "deals",
) {
  const map = new Map<string, string[]>();
  const uniqueIds = [...new Set(ids)];
  for (let index = 0; index < uniqueIds.length; index += 100) {
    type Input = { id: string; after?: string };
    const queue: Input[][] = [uniqueIds.slice(index, index + 100).map((id) => ({ id }))];
    const seenCursors = new Set<string>();
    while (queue.length) {
      const inputs = queue.shift()!;
      const result = await request<{ results: Array<{ from: { id: number | string }; to: Array<{ toObjectId: number | string }>; paging?: { next?: { after: string } } }>; errors?: Array<{ category?: string; message?: string; context?: Record<string, string[]> }>; numErrors?: number }>(
        `/crm/associations/${API_VERSION}/${from}/${to}/batch/read`,
        { method: "POST", body: JSON.stringify({ inputs }) }
      );
      const pending = new Map(inputs.map((input) => [input.id, input]));
      if (result.numErrors != null && result.numErrors !== (result.errors?.length ?? 0)) {
        throw new Error("HubSpot ilişki yanıtının hata sayısı tutarsız.");
      }
      // HubSpot represents an existing record with no links as OBJECT_NOT_FOUND
      // in batch reads. Only its explicit, ID-scoped empty-association response
      // is normal; missing objects, scope errors and other partial failures fail.
      const errors = result.errors?.filter((error) => {
        const emptyIds = error.context?.fromObjectId?.map(String);
        const sourceName = from === "invoices" ? "invoice" : from === "orders" ? "order" : "deal";
        const targetName = to === "deals" ? "deal" : "company";
        const portalEmptyMessage = error.message?.match(new RegExp(`^No ${targetName} is associated with ${sourceName} (\\d+)\\.?$`, "i"));
        const explicitEmpty = /^No associations found/i.test(error.message ?? "")
          || (portalEmptyMessage && emptyIds?.length === 1 && emptyIds[0] === portalEmptyMessage[1]);
        if (error.category !== "OBJECT_NOT_FOUND" || !explicitEmpty
          || !emptyIds?.length || emptyIds.some((id) => !pending.has(id) || pending.get(id)?.after)) return true;
        for (const id of emptyIds) {
          pending.delete(id);
          map.set(id, []);
        }
        return false;
      });
      const checked = errors && result.errors?.length ? { ...result, errors, numErrors: errors.length } : result;
      const next: Input[] = [];
      for (const row of batchResults(checked, `${from} → ${to} associations`)) {
        const id = String(row.from.id);
        if (!pending.delete(id) || !Array.isArray(row.to)
          || row.to.some((item) => !/^\d+$/.test(String(item.toObjectId)))) {
          throw new Error("HubSpot ilişki yanıtı tutarsız.");
        }
        map.set(id, Array.from(new Set([...(map.get(id) ?? []), ...row.to.map((item) => String(item.toObjectId))])));
        const after = row.paging?.next?.after;
        if (row.paging?.next && !after) throw new Error("HubSpot ilişki sayfalaması eksik.");
        if (after) {
          const cursor = `${id}:${after}`;
          if (seenCursors.has(cursor)) throw new Error("HubSpot ilişki sayfalaması ilerlemiyor.");
          seenCursors.add(cursor);
          next.push({ id, after });
        }
      }
      // No row does not imply no links. Re-read silent omissions individually,
      // retaining the page cursor. A second omission blocks publication.
      if (pending.size && inputs.length === 1) throw new Error("HubSpot ilişki yanıtı eksik.");
      for (const input of pending.values()) queue.push([input]);
      if (next.length) queue.push(next);
    }
  }
  return map;
}

export async function associateHubSpotInvoiceToDeal(invoiceId: string, dealId: string) {
  return request<unknown>(
    `${objectPath("invoices")}/${encodeURIComponent(invoiceId)}/associations/default/deals/${encodeURIComponent(dealId)}`,
    { method: "PUT" },
  );
}

export function parseHubSpotAmount(value: string | undefined, property: string) {
  const raw = value?.trim();
  if (!raw) return 0;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) throw new Error(`HubSpot ${property} geçerli bir tutar değil: "${raw}"`);
  return parsed;
}

const amount = (row: HubSpotObject, property: string) => parseHubSpotAmount(row.properties[property], property);
const lower = (value?: string) => (value ?? "").trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export function hubspotDealState(row: HubSpotObject, stages: StageMap): "open" | "won" | "lost" {
  const stage = stages.get(row.properties.dealstage || "");
  const won = row.properties.hs_is_closed_won === "true" || (stage?.isClosed === true && stage.probability === 1);
  if (won) return "won";
  const closed = row.properties.hs_is_closed === "true" || stage?.isClosed === true;
  return closed ? "lost" : "open";
}

export function isHubSpotOpenOrder(row: HubSpotObject, stages: StageMap) {
  const stage = stages.get(row.properties.hs_pipeline_stage || "");
  const cancellationMarkers = new Set(["cancelled", "canceled", "iptal"]);
  if (cancellationMarkers.has(lower(row.properties.hs_pipeline_stage)) || cancellationMarkers.has(lower(stage?.label))) return false;
  return stage?.isClosed === false || (stage?.isClosed == null && lower(stage?.label) === "open");
}

export function isIncludedInvoice(row: HubSpotObject, cancelledValue = "cancelled") {
  return row.properties.status !== cancelledValue;
}

export type InvoiceStatusContract = { property: HubSpotProperty; cancelledValue: string };

export function validateInvoiceStatusProperty(catalog: HubSpotProperty[]): InvoiceStatusContract {
  const property = catalog.find((item) => item.name === "status");
  const options = property?.options ?? [];
  const cancelled = options.find((option) => lower(option.value) === "cancelled");
  const invoiced = options.find((option) => lower(option.value) === "invoiced");
  if (!property || !cancelled || !invoiced) {
    throw new Error("HubSpot invoice custom status sözleşmesi bulunamadı (status: invoiced/cancelled)");
  }
  return { property, cancelledValue: cancelled.value };
}

export async function fetchHubSpotData() {
  const [deals, invoices, orders, dealStages, orderStages, ownerMap, invoiceCatalog] = await Promise.all([
    fetchHubSpotObjects("deals", ["dealname", "dealstage", "createdate", "closedate", "amount_in_home_currency", "hs_projected_amount_in_home_currency", "hs_is_closed", "hs_is_closed_won", "dealtype", "country", "vendor_name", "revenue_type", "ereteam_domain", "hubspot_owner_id"]),
    fetchHubSpotObjects("invoices", ["hs_number", "invoice_name", "hs_invoice_latest_company_name", "hs_invoice_date", "hs_amount_billed_in_company_currency", "status", "hs_invoice_status", "country", "vendor_name", "revenue_type", "ereteam_domain", "hubspot_owner_id"]),
    fetchHubSpotObjects("orders", ["hs_order_name", "hs_pipeline_stage", "hs_processed_date", "hs_homecurrency_amount", "country", "vendor_name", "revenue_type", "ereteam_domain", "hubspot_owner_id"]),
    fetchHubSpotStages("deals"),
    fetchHubSpotStages("orders"),
    fetchHubSpotOwners(),
    fetchHubSpotPropertyCatalog("invoices"),
  ]);
  const invoiceStatusContract = validateInvoiceStatusProperty(invoiceCatalog);
  const [invoiceDeals, orderDeals] = await Promise.all([
    fetchHubSpotAssociations("invoices", invoices.map((row) => row.id)),
    fetchHubSpotAssociations("orders", orders.map((row) => row.id)),
  ]);
  return {
    deals, invoices, orders, dealStages, orderStages, ownerMap, invoiceDeals, orderDeals,
    invoiceCancelledValue: invoiceStatusContract.cancelledValue,
  };
}

export function dealRecord(
  row: HubSpotObject,
  ownerMap: Map<string, string>,
  options: { dateProperty?: "createdate" | "closedate"; stage?: string; now?: Date; issues?: string[] } = {},
): SparkRecord {
  const createdAt = new Date(row.properties.createdate || "").getTime();
  const dealType = lower(row.properties.dealtype);
  const ageDays = Number.isFinite(createdAt) && options.now
    ? Math.max(0, Math.floor((options.now.getTime() - createdAt) / 86_400_000))
    : undefined;
  return {
    id: row.id,
    objectType: "Deal",
    name: row.properties.dealname || `Deal ${row.id}`,
    date: options.dateProperty
      ? row.properties[options.dateProperty]
      : row.properties.closedate || row.properties.createdate,
    amount: amount(row, "amount_in_home_currency"),
    owner: ownerMap.get(row.properties.hubspot_owner_id || ""),
    country: row.properties.country,
    revenueTypes: (row.properties.revenue_type ?? "").split(";").map((value) => value.trim()).filter(Boolean),
    domain: row.properties.ereteam_domain?.trim(),
    stage: options.stage,
    dealType: dealType === "newbusiness" ? "New Business" : dealType === "existingbusiness" ? "Existing Business" : row.properties.dealtype?.trim() || "Belirtilmemiş",
    weightedAmount: amount(row, "hs_projected_amount_in_home_currency"),
    ageDays,
    issues: options.issues,
    url: `https://app.hubspot.com/contacts/${PORTAL_ID}/record/0-3/${row.id}?utm_source=spark_dashboard&utm_medium=web&utm_campaign=revenue_growth`,
  };
}

export function invoiceRecord(row: HubSpotObject, ownerMap: Map<string, string>): SparkRecord {
  return {
    id: row.id,
    objectType: "Invoice",
    name: [row.properties.hs_number, row.properties.invoice_name].filter(Boolean).join(" · ") || `Invoice ${row.id}`,
    date: row.properties.hs_invoice_date,
    invoiceStatus: row.properties.hs_invoice_status,
    amount: amount(row, "hs_amount_billed_in_company_currency"),
    owner: ownerMap.get(row.properties.hubspot_owner_id || ""),
    company: row.properties.hs_invoice_latest_company_name,
    country: row.properties.country,
    revenueTypes: (row.properties.revenue_type ?? "").split(";").map((value) => value.trim()).filter(Boolean),
    domain: row.properties.ereteam_domain?.trim(),
    url: `https://app.hubspot.com/contacts/${PORTAL_ID}/objects/0-53?filters=%5B%7B%22property%22%3A%22hs_object_id%22%2C%22operator%22%3A%22EQ%22%2C%22value%22%3A%22${row.id}%22%7D%5D&utm_source=spark_dashboard&utm_medium=web&utm_campaign=revenue_growth`,
  };
}

export function orderRecord(row: HubSpotObject, ownerMap: Map<string, string>): SparkRecord {
  return {
    id: row.id,
    objectType: "Order",
    name: row.properties.hs_order_name || `Order ${row.id}`,
    date: row.properties.hs_processed_date,
    amount: amount(row, "hs_homecurrency_amount"),
    owner: ownerMap.get(row.properties.hubspot_owner_id || ""),
    country: row.properties.country,
    revenueTypes: (row.properties.revenue_type ?? "").split(";").map((value) => value.trim()).filter(Boolean),
    domain: row.properties.ereteam_domain?.trim(),
    url: `https://app.hubspot.com/contacts/${PORTAL_ID}/record/0-123/${row.id}?utm_source=spark_dashboard&utm_medium=web&utm_campaign=revenue_growth`,
  };
}

export const hubspotHelpers = { amount, lower };
