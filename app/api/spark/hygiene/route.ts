import { readJson, isForeignWrite } from "@/lib/server/request";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hasSparkSession } from "@/lib/spark/session";
import { getClientIp, rateLimit } from "@/lib/rateLimit";
import type { HygieneReason } from "@/lib/spark/hygieneResults";
import {
  associationSchema, conflictReason, dealOnlyProperties, editableCatalog,
  eligibilityFields, matchesWrittenValue, objectTypes, updateSchema, type Outcome,
} from "@/lib/spark/hygienePolicy";
import { isReportingYear, reportDateKey } from "@/lib/spark/time";
import {
  associateHubSpotInvoiceToDeal,
  fetchHubSpotAssociations,
  fetchHubSpotObjects,
  fetchHubSpotObjectsByIds,
  fetchHubSpotOwners,
  fetchHubSpotPropertyCatalog,
  fetchHubSpotStages,
  isIncludedInvoice,
  updateHubSpotObjectPropertiesBatch,
  validateInvoiceStatusProperty,
} from "@/lib/spark/hubspot";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await hasSparkSession(request.cookies))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = await rateLimit(`spark-hygiene-options:${getClientIp(request)}`, 20, 10 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json(
    { error: limit.unavailable ? "Servis geçici olarak kullanılamıyor." : "Çok fazla istek." },
    { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
  );

  try {
    if (request.nextUrl.searchParams.get("resource") === "deals") {
      const deals = await fetchHubSpotObjects("deals", ["dealname", "closedate"]);
      return NextResponse.json({
        deals: deals
          .map((deal) => ({
            id: deal.id,
            name: deal.properties.dealname || `Deal ${deal.id}`,
            date: deal.properties.closedate,
          }))
          .sort((left, right) => (right.date || "").localeCompare(left.date || "") || left.name.localeCompare(right.name, "tr-TR")),
      });
    }
    if (request.nextUrl.searchParams.get("resource") === "deal-amounts") {
      const ids = z.array(z.string().regex(/^\d+$/).max(30)).min(1).max(50)
        .safeParse(request.nextUrl.searchParams.get("ids")?.split(","));
      if (!ids.success) return NextResponse.json({ error: "Geçersiz Deal listesi." }, { status: 400 });
      const records = await fetchHubSpotObjectsByIds("deals", ids.data, ["deal_currency_code"]);
      return NextResponse.json({ records: records.map((row) => ({ id: row.id, currency: row.properties.deal_currency_code })) });
    }
    const [deals, invoices, orders, owners] = await Promise.all([
      fetchHubSpotPropertyCatalog("deals"),
      fetchHubSpotPropertyCatalog("invoices"),
      fetchHubSpotPropertyCatalog("orders"),
      fetchHubSpotOwners(),
    ]);
    return NextResponse.json({
      objects: {
        Deal: editableCatalog(deals, "Deal", owners),
        Invoice: editableCatalog(invoices, "Invoice"),
        Order: editableCatalog(orders, "Order"),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "HubSpot seçenekleri okunamadı." },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  if (isForeignWrite(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!(await hasSparkSession(request.cookies))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = await rateLimit(`spark-hygiene-association:${getClientIp(request)}`, 40, 10 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json(
    { error: limit.unavailable ? "Servis geçici olarak kullanılamıyor." : "Çok fazla bağlantı isteği." },
    { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
  );

  try {
    const parsed = associationSchema.safeParse(await readJson(request));
    if (!parsed.success) return NextResponse.json({ error: "Geçersiz Invoice veya Deal." }, { status: 400 });

    const { invoiceId, dealId } = parsed.data;
    const [invoices, deals, catalog, associations] = await Promise.all([
      fetchHubSpotObjectsByIds("invoices", [invoiceId], ["hs_invoice_date", "status"]),
      fetchHubSpotObjectsByIds("deals", [dealId], ["dealname"]),
      fetchHubSpotPropertyCatalog("invoices"),
      fetchHubSpotAssociations("invoices", [invoiceId]),
    ]);
    const invoice = invoices.find(item => item.id === invoiceId);
    if (!invoice || !deals.some((deal) => deal.id === dealId)) {
      return NextResponse.json({ error: "Invoice veya Deal HubSpot'ta bulunamadı." }, { status: 404 });
    }
    const linked = associations.get(invoiceId);
    if (!linked) throw new Error("Faturanın Deal bağlantıları doğrulanamadı.");
    if (!isReportingYear(invoice.properties.hs_invoice_date, parsed.data.reportYear)
        || !isIncludedInvoice(invoice, validateInvoiceStatusProperty(catalog).cancelledValue)) {
      return NextResponse.json({ error: "Fatura artık bu rapor kapsamında değil. Veriyi yenileyin." }, { status: 409 });
    }
    if (linked.length) {
      return NextResponse.json({ error: "Invoice zaten bir Deal kaydına bağlı." }, { status: 409 });
    }

    await associateHubSpotInvoiceToDeal(invoiceId, dealId);
    const verified = await fetchHubSpotAssociations("invoices", [invoiceId]);
    if (!verified.get(invoiceId)?.includes(dealId)) {
      throw new Error("Deal bağlantısı HubSpot'tan doğrulanamadı. Veriyi yenileyip kontrol edin.");
    }
    return NextResponse.json({ ok: true, invoiceId, dealId });
  } catch {
    return NextResponse.json(
      { error: "Invoice Deal'e bağlanamadı." },
      { status: 503 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  if (isForeignWrite(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!(await hasSparkSession(request.cookies))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = await rateLimit(`spark-hygiene-write:${getClientIp(request)}`, 40, 10 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json(
    { error: limit.unavailable ? "Servis geçici olarak kullanılamıyor." : "Çok fazla güncelleme isteği." },
    { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
  );

  try {
    const parsed = updateSchema.safeParse(await readJson(request));
    if (!parsed.success) return NextResponse.json({ error: "Geçersiz güncelleme." }, { status: 400 });

    const uniqueObjectTypes = Array.from(new Set(parsed.data.records.map((record) => record.objectType)));
    const { property: propertyName, values } = parsed.data;
    if (dealOnlyProperties.has(propertyName) && (uniqueObjectTypes.length !== 1 || uniqueObjectTypes[0] !== "Deal" || values.length !== 1)) {
      return NextResponse.json({ error: "Kapanış tarihi, owner ve tutar yalnız Deal kayıtlarında tek değerle güncellenebilir." }, { status: 400 });
    }
    let normalizedValue = values[0];
    if (propertyName === "closedate") {
      const date = new Date(`${normalizedValue}T00:00:00+03:00`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedValue) || !Number.isFinite(date.getTime()) || reportDateKey(date) !== normalizedValue || normalizedValue < reportDateKey(new Date())) {
        return NextResponse.json({ error: "Kapanış tarihi bugün veya sonrası için geçerli bir tarih olmalı." }, { status: 400 });
      }
      normalizedValue = date.toISOString();
    }
    if (propertyName === "amount") {
      if (!/^-?\d+(\.\d+)?$/.test(normalizedValue) || !Number.isFinite(Number(normalizedValue)) || Number(normalizedValue) === 0 || !parsed.data.currency) {
        return NextResponse.json({ error: "Sıfırdan farklı geçerli bir tutar ve dealın para birimini belirtin." }, { status: 400 });
      }
      normalizedValue = String(Number(normalizedValue));
      const ids = parsed.data.records.map((record) => record.id);
      const deals = await fetchHubSpotObjectsByIds("deals", ids, ["deal_currency_code"]);
      const byId = new Map(deals.map((row) => [row.id, row.properties.deal_currency_code]));
      if (ids.some((id) => byId.get(id) !== parsed.data.currency)) {
        const refs = parsed.data.records.map(({ objectType, id }) => ({ objectType, id }));
        return NextResponse.json({
          ok: false, updated: [], conflicts: refs.filter(row => byId.get(row.id) !== parsed.data.currency),
          failed: refs.filter(row => byId.get(row.id) === parsed.data.currency),
          reasons: refs.map(ref => ({
            ...ref, reason: !byId.has(ref.id) ? "missing" : byId.get(ref.id) === parsed.data.currency ? "mixedCurrency" : "currency",
          })),
          error: "Deal bulunamadı veya para birimi değişti. Aynı para birimindeki kayıtları seçip yeniden deneyin.",
        }, { status: 409 });
      }
    }
    if (parsed.data.property === "hs_invoice_status" && (uniqueObjectTypes.length !== 1 || uniqueObjectTypes[0] !== "Invoice" || parsed.data.values.length !== 1 || parsed.data.values[0] !== "paid")) {
      return NextResponse.json({ error: "Invoice status yalnız Invoice kayıtlarında Paid olarak güncellenebilir." }, { status: 400 });
    }
    const catalogs = new Map(await Promise.all(uniqueObjectTypes.map(async (objectType) => [
      objectType,
      await fetchHubSpotPropertyCatalog(objectTypes[objectType]),
    ] as const)));
    const owners = propertyName === "hubspot_owner_id" ? await fetchHubSpotOwners() : undefined;
    for (const objectType of uniqueObjectTypes) {
      const property = catalogs.get(objectType)?.find((item) => item.name === parsed.data.property);
      if (property?.modificationMetadata?.readOnlyValue) {
        return NextResponse.json({ error: `${property.label} HubSpot'ta salt okunur.` }, { status: 400 });
      }
      if (dealOnlyProperties.has(propertyName)) {
        const valid = propertyName === "closedate" ? property?.type === "datetime"
          : propertyName === "amount" ? property?.type === "number"
          : Boolean(property && owners?.has(normalizedValue));
        if (!valid) return NextResponse.json({ error: "Alan veya seçilen owner HubSpot kataloğunda bulunamadı." }, { status: 400 });
        continue;
      }
      const allowedValues = new Set(property?.options?.filter((option) => !option.hidden).map((option) => option.value) ?? []);
      if (!property || !allowedValues.size || parsed.data.values.some((value) => !allowedValues.has(value))) {
        return NextResponse.json({ error: `${objectType} için seçilen değer HubSpot kataloğunda bulunamadı.` }, { status: 400 });
      }
      if (property.fieldType !== "checkbox" && parsed.data.values.length !== 1) {
        return NextResponse.json({ error: `${property.label} yalnız bir değer kabul eder.` }, { status: 400 });
      }
    }

    const change = parsed.data;
    const updated: Outcome[] = [];
    const conflicts: Outcome[] = [];
    const failed: Outcome[] = [];
    const reasons: Array<Outcome & { reason: HygieneReason }> = [];
    function assign(group: Outcome[], ref: Outcome, reason: HygieneReason) {
      group.push(ref);
      reasons.push({ ...ref, reason });
    }
    const cancelled = catalogs.has("Invoice") ? validateInvoiceStatusProperty(catalogs.get("Invoice")!).cancelledValue : undefined;
    const [dealStages, orderStages] = await Promise.all([
      catalogs.has("Deal") ? fetchHubSpotStages("deals") : new Map(),
      catalogs.has("Order") ? fetchHubSpotStages("orders") : new Map(),
    ]);

    await Promise.all(uniqueObjectTypes.map(async (objectType) => {
      const type = objectTypes[objectType];
      const stages = objectType === "Deal" ? dealStages : orderStages;
      const multiple = catalogs.get(objectType)?.find(item => item.name === propertyName)?.fieldType === "checkbox";
      const value = multiple ? values.join(";") : normalizedValue;
      const records = change.records.filter(row => row.objectType === objectType);
      const verifyFields = propertyName === "amount" ? ["amount", "deal_currency_code"] : [propertyName];
      const fields = [...new Set([...eligibilityFields[objectType], ...verifyFields,
        ...(propertyName === "amount" ? ["amount_in_home_currency"] : [])])];

      // Check each ten-record batch immediately before writing it. Verify every
      // candidate even after a timeout or 207 because a subset may have changed.
      for (let offset = 0; offset < records.length; offset += 10) {
        const batch = records.slice(offset, offset + 10);
        const fresh = await fetchHubSpotObjectsByIds(type, batch.map(row => row.id), fields).catch(() => null);
        const current = new Map(fresh?.map(row => [row.id, row]));
        const candidates: Outcome[] = [];
        for (const record of batch) {
          const ref = { objectType, id: record.id };
          const row = current.get(record.id);
          if (!row) { assign(failed, ref, fresh ? "missing" : "unreadable"); continue; }
          try {
            const reason = conflictReason(change, record, row, stages, cancelled);
            if (reason) assign(conflicts, ref, reason);
            else candidates.push(ref);
          } catch {
            assign(failed, ref, "invalid");
          }
        }
        if (!candidates.length) continue;
        const acknowledged = await updateHubSpotObjectPropertiesBatch(type, candidates.map(({ id }) => ({
          id, properties: { [propertyName]: value },
        }))).then(() => true, () => false);
        const verified = await fetchHubSpotObjectsByIds(type, candidates.map(row => row.id), verifyFields).catch(() => []);
        const byId = new Map(verified.map(row => [row.id, row]));
        for (const ref of candidates) {
          const row = byId.get(ref.id);
          if (!row) assign(failed, ref, "readback");
          else if (matchesWrittenValue(change, row, value, multiple)) assign(updated, ref, "verified");
          else assign(failed, ref, acknowledged ? "mismatch" : "write");
        }
      }
    }));
    const status = updated.length ? 200 : failed.length ? 503 : 409;
    return NextResponse.json({
      ok: !conflicts.length && !failed.length, property: propertyName, values,
      updated, conflicts, failed, reasons,
      error: status === 503 ? "Güncellemeler doğrulanamadı. Veriyi yenileyip kontrol edin."
        : status === 409 ? "Kayıtlar değişti. Veriyi yenileyin." : undefined,
    }, { status });
  } catch {
    return NextResponse.json(
      { error: "HubSpot kayıtları doğrulanamadı. Veriyi yenileyip kontrol edin." },
      { status: 503 },
    );
  }
}
