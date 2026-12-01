import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySessionToken } from "@/lib/presales/session";
import { getClientIp, rateLimit } from "@/lib/rateLimit";
import { editableHygieneProperties } from "@/lib/spark/hygiene";
import { reportDateKey } from "@/lib/spark/time";
import {
  associateHubSpotInvoiceToDeal,
  fetchHubSpotAssociations,
  fetchHubSpotObjects,
  fetchHubSpotObjectsByIds,
  fetchHubSpotOwners,
  fetchHubSpotPropertyCatalog,
  updateHubSpotObjectPropertiesBatch,
} from "@/lib/spark/hubspot";

export const dynamic = "force-dynamic";

const SPARK_SESSION_COOKIE = "spark_session";
const objectTypes = {
  Deal: "deals",
  Invoice: "invoices",
  Order: "orders",
} as const;
const dealOnlyProperties = new Set(["closedate", "hubspot_owner_id", "amount"]);
const updateSchema = z.object({
  records: z.array(z.object({
    objectType: z.enum(["Deal", "Invoice", "Order"]),
    id: z.string().regex(/^\d+$/).max(30),
  })).min(1).max(50),
  property: z.enum(editableHygieneProperties),
  values: z.array(z.string().trim().min(1).max(200)).min(1).max(20),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
});
const associationSchema = z.object({
  invoiceId: z.string().regex(/^\d+$/).max(30),
  dealId: z.string().regex(/^\d+$/).max(30),
});

async function authorized(request: NextRequest) {
  return verifySessionToken(request.cookies.get(SPARK_SESSION_COOKIE)?.value, "spark");
}

function editableCatalog(catalog: Awaited<ReturnType<typeof fetchHubSpotPropertyCatalog>>, objectType: keyof typeof objectTypes, owners = new Map<string, string>()) {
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

export async function GET(request: NextRequest) {
  if (!(await authorized(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "HubSpot seçenekleri okunamadı." },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  if (!(await authorized(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = await rateLimit(`spark-hygiene-association:${getClientIp(request)}`, 40, 10 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json(
    { error: limit.unavailable ? "Servis geçici olarak kullanılamıyor." : "Çok fazla bağlantı isteği." },
    { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
  );

  try {
    const parsed = associationSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Geçersiz Invoice veya Deal." }, { status: 400 });

    const { invoiceId, dealId } = parsed.data;
    const [invoices, deals, associations] = await Promise.all([
      fetchHubSpotObjectsByIds("invoices", [invoiceId], ["hs_number", "invoice_name"]),
      fetchHubSpotObjectsByIds("deals", [dealId], ["dealname"]),
      fetchHubSpotAssociations("invoices", [invoiceId]),
    ]);
    if (!invoices.some((invoice) => invoice.id === invoiceId) || !deals.some((deal) => deal.id === dealId)) {
      return NextResponse.json({ error: "Invoice veya Deal HubSpot'ta bulunamadı." }, { status: 404 });
    }
    if ((associations.get(invoiceId) ?? []).length) {
      return NextResponse.json({ error: "Invoice zaten bir Deal kaydına bağlı." }, { status: 409 });
    }

    await associateHubSpotInvoiceToDeal(invoiceId, dealId);
    const verified = await fetchHubSpotAssociations("invoices", [invoiceId]);
    if (!verified.get(invoiceId)?.includes(dealId)) {
      throw new Error("Deal bağlantısı HubSpot'tan doğrulanamadı. Veriyi yenileyip kontrol edin.");
    }
    return NextResponse.json({ ok: true, invoiceId, dealId });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invoice Deal'e bağlanamadı." },
      { status: 503 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await authorized(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = await rateLimit(`spark-hygiene-write:${getClientIp(request)}`, 40, 10 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json(
    { error: limit.unavailable ? "Servis geçici olarak kullanılamıyor." : "Çok fazla güncelleme isteği." },
    { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
  );

  try {
    const parsed = updateSchema.safeParse(await request.json());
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
        return NextResponse.json({ error: "Deal bulunamadı veya para birimi değişti. Aynı para birimindeki kayıtları seçip yeniden deneyin." }, { status: 409 });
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

    await Promise.all(uniqueObjectTypes.map(async (objectType) => {
      const property = catalogs.get(objectType)?.find((item) => item.name === parsed.data.property);
      const value = dealOnlyProperties.has(propertyName) ? normalizedValue
        : property?.fieldType === "checkbox" ? values.join(";") : values[0];
      await updateHubSpotObjectPropertiesBatch(
        objectTypes[objectType],
        parsed.data.records
          .filter((record) => record.objectType === objectType)
          .map((record) => ({ id: record.id, properties: { [parsed.data.property]: value } })),
      );
      const ids = parsed.data.records.filter((record) => record.objectType === objectType).map((record) => record.id);
      const verified = await fetchHubSpotObjectsByIds(objectTypes[objectType], ids, propertyName === "amount" ? ["amount", "deal_currency_code"] : [propertyName]);
      const byId = new Map(verified.map((row) => [row.id, row.properties[parsed.data.property]]));
      if (propertyName === "amount" && ids.some((id) => verified.find((row) => row.id === id)?.properties.deal_currency_code !== parsed.data.currency)) {
        throw new Error("Tutar güncellendi ancak para birimi doğrulanamadı. Veriyi yenileyip HubSpot kaydını kontrol edin.");
      }
      const expected = new Set(parsed.data.values);
      if (ids.some((id) => {
        const actual = byId.get(id);
        if (propertyName === "amount") return !actual?.trim() || Number(actual) !== Number(value);
        if (propertyName === "closedate") return (actual && /^\d+$/.test(actual) ? Number(actual) : Date.parse(actual ?? "")) !== Date.parse(value);
        if (property?.fieldType !== "checkbox") return actual !== value;
        const tokens = new Set((actual ?? "").split(";").map((item) => item.trim()).filter(Boolean));
        return tokens.size !== expected.size || [...expected].some((item) => !tokens.has(item));
      })) throw new Error("Güncelleme HubSpot'tan doğrulanamadı. Bazı kayıtlar işlenmiş olabilir; veriyi yenileyip kontrol edin.");
    }));
    return NextResponse.json({
      ok: true,
      property: parsed.data.property,
      values: parsed.data.values,
      updated: parsed.data.records,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "HubSpot kaydı güncellenemedi." },
      { status: 503 },
    );
  }
}
