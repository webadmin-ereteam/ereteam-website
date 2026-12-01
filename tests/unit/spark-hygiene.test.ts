import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), limit: vi.fn(), catalog: vi.fn(), objects: vi.fn(), read: vi.fn(), owners: vi.fn(), associations: vi.fn(), update: vi.fn(), link: vi.fn(),
}));
vi.mock("@/lib/presales/session", () => ({ verifySessionToken: mocks.auth }));
vi.mock("@/lib/rateLimit", () => ({ getClientIp: () => "test", rateLimit: mocks.limit }));
vi.mock("@/lib/spark/hubspot", () => ({
  fetchHubSpotPropertyCatalog: mocks.catalog, fetchHubSpotObjects: mocks.objects,
  fetchHubSpotObjectsByIds: mocks.read, fetchHubSpotAssociations: mocks.associations,
  fetchHubSpotOwners: mocks.owners,
  updateHubSpotObjectPropertiesBatch: mocks.update, associateHubSpotInvoiceToDeal: mocks.link,
}));
import { GET, PATCH, POST } from "@/app/api/spark/hygiene/route";

const request = (method: string, body?: unknown, query = "") => new NextRequest(`https://example.test/api/spark/hygiene${query}`, {
  method, headers: { cookie: "spark_session=test", "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
const paid = { records: [{ objectType: "Invoice", id: "1" }], property: "hs_invoice_status", values: ["paid"] };
const dealChange = (property: string, value: string, currency?: string) => ({ records: [{ objectType: "Deal", id: "1" }], property, values: [value], ...(currency ? { currency } : {}) });
const operationalProperties = [
  { name: "closedate", label: "Close Date", type: "datetime" },
  { name: "hubspot_owner_id", label: "Deal owner", type: "enumeration" },
  { name: "amount", label: "Amount", type: "number" },
];

describe("Spark bidirectional hygiene contract", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T12:00:00Z"));
    mocks.auth.mockResolvedValue(true);
    mocks.limit.mockResolvedValue({ allowed: true });
    mocks.catalog.mockResolvedValue([
      { name: "hs_invoice_status", options: [{ value: "paid" }, { value: "open" }] },
      { name: "country", options: [{ value: "USA" }, { value: "Turkiye" }, { value: "hidden", hidden: true }] },
      { name: "vendor_name", fieldType: "checkbox", options: [{ value: "IBM" }, { value: "Ereteam" }] },
      ...operationalProperties,
    ]);
    mocks.owners.mockResolvedValue(new Map([["42", "Test Owner"], ["43", "Other Owner"]]));
    mocks.read.mockImplementation(async (_type: string, ids: string[]) => ids.map(id => ({ id, properties: { hs_invoice_status: "paid", country: "USA", vendor_name: "IBM;Ereteam" } })));
    mocks.associations.mockResolvedValue(new Map());
    mocks.update.mockResolvedValue([]);
  });
  afterEach(() => vi.useRealTimers());

  it.each([GET, PATCH, POST])("requires a Spark audience session before any access", async handler => {
    mocks.auth.mockResolvedValue(false);
    expect((await handler(request(handler === GET ? "GET" : handler === POST ? "POST" : "PATCH", handler === GET ? undefined : paid))).status).toBe(401);
    expect(mocks.auth).toHaveBeenCalledWith("test", "spark");
    expect(mocks.catalog).not.toHaveBeenCalled(); expect(mocks.update).not.toHaveBeenCalled(); expect(mocks.link).not.toHaveBeenCalled();
  });

  it("exposes only Paid and visible enum choices", async () => {
    const body = await (await GET(request("GET"))).json();
    expect(body.objects.Invoice.hs_invoice_status.options.map((o: { value: string }) => o.value)).toEqual(["paid"]);
    expect(body.objects.Deal.country.options.map((o: { value: string }) => o.value)).toEqual(["USA", "Turkiye"]);
  });

  it("confirms Paid by reading the invoice back before reporting success", async () => {
    expect((await PATCH(request("PATCH", paid))).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith("invoices", [{ id: "1", properties: { hs_invoice_status: "paid" } }]);
    expect(mocks.read).toHaveBeenCalledWith("invoices", ["1"], ["hs_invoice_status"]);
  });

  it.each([
    { ...paid, values: ["open"] }, { ...paid, records: [{ objectType: "Deal", id: "1" }] },
    { ...paid, property: "amount" }, { ...paid, values: ["paid", "open"] },
    { ...paid, records: Array.from({ length: 51 }, (_, i) => ({ objectType: "Invoice", id: String(i) })) },
    { ...paid, records: [{ objectType: "Invoice", id: "invalid" }] },
    { ...paid, property: "country", values: ["hidden"] }, { ...paid, property: "country", values: ["USA", "Turkiye"] },
  ])("rejects invalid or out-of-scope changes before writing", async body => {
    expect((await PATCH(request("PATCH", body))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("does not claim success when HubSpot returns an unchanged or missing invoice", async () => {
    mocks.read.mockResolvedValue([{ id: "1", properties: { hs_invoice_status: "open" } }]);
    expect((await PATCH(request("PATCH", paid))).status).toBe(503);
    mocks.read.mockResolvedValue([]);
    expect((await PATCH(request("PATCH", paid))).status).toBe(503);
  });

  it("compares multi-select values as sets across mixed object updates", async () => {
    const body = { records: [{ objectType: "Deal", id: "1" }, { objectType: "Order", id: "2" }], property: "vendor_name", values: ["Ereteam", "IBM"] };
    expect((await PATCH(request("PATCH", body))).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledTimes(2);
    mocks.read.mockResolvedValue([{ id: "1", properties: { vendor_name: "IBM" } }]);
    expect((await PATCH(request("PATCH", body))).status).toBe(503);
  });

  it("validates every object catalog before the first mixed-object write", async () => {
    mocks.catalog.mockImplementation(async type => type === "orders" ? [] : [{ name: "country", options: [{ value: "USA" }] }]);
    expect((await PATCH(request("PATCH", { records: [{ objectType: "Deal", id: "1" }, { objectType: "Order", id: "2" }], property: "country", values: ["USA"] }))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("returns an explicit error when HubSpot refuses a write", async () => {
    mocks.update.mockRejectedValue(new Error("HubSpot: 403"));
    expect((await PATCH(request("PATCH", paid))).status).toBe(503);
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("checks both records and verifies an association after writing", async () => {
    mocks.associations.mockResolvedValueOnce(new Map()).mockResolvedValueOnce(new Map([["1", ["2"]]]));
    expect((await POST(request("POST", { invoiceId: "1", dealId: "2" }))).status).toBe(200);
    expect(mocks.link).toHaveBeenCalledWith("1", "2");
    expect(mocks.associations).toHaveBeenCalledTimes(2);
  });

  it("blocks already-associated and missing invoices", async () => {
    mocks.associations.mockResolvedValue(new Map([["1", ["3"]]]));
    expect((await POST(request("POST", { invoiceId: "1", dealId: "2" }))).status).toBe(409);
    mocks.read.mockResolvedValue([]);
    expect((await POST(request("POST", { invoiceId: "1", dealId: "2" }))).status).toBe(404);
    expect(mocks.link).not.toHaveBeenCalled();
  });

  it("does not claim an association succeeded without readback confirmation", async () => {
    expect((await POST(request("POST", { invoiceId: "1", dealId: "2" }))).status).toBe(503);
  });

  it("fails closed when distributed rate limiting is unavailable", async () => {
    mocks.limit.mockResolvedValue({ allowed: false, unavailable: true, retryAfterSeconds: 60 });
    expect((await PATCH(request("PATCH", paid))).status).toBe(503);
    expect(mocks.catalog).not.toHaveBeenCalled(); expect(mocks.update).not.toHaveBeenCalled();
  });

  it("offers date, active owners and native-currency amount controls only on deals", async () => {
    const body = await (await GET(request("GET"))).json();
    expect(body.objects.Deal.closedate.kind).toBe("date");
    expect(body.objects.Deal.amount.kind).toBe("number");
    expect(body.objects.Deal.hubspot_owner_id.options).toEqual(expect.arrayContaining([{ label: "Test Owner", value: "42" }]));
    expect(body.objects.Deal.hs_invoice_status).toBeUndefined();
    expect(body.objects.Invoice.amount).toBeUndefined();
    expect(body.objects.Order.closedate).toBeUndefined();
    expect(body.objects.Order.hs_invoice_status).toBeUndefined();
  });

  it("loads live deal currencies with bounded and validated record IDs", async () => {
    mocks.read.mockResolvedValue([{ id: "1", properties: { deal_currency_code: "EUR" } }]);
    const body = await (await GET(request("GET", undefined, "?resource=deal-amounts&ids=1"))).json();
    expect(body.records).toEqual([{ id: "1", currency: "EUR" }]);
    expect(mocks.read).toHaveBeenCalledWith("deals", ["1"], ["deal_currency_code"]);
    mocks.read.mockClear();
    expect((await GET(request("GET", undefined, "?resource=deal-amounts&ids=invalid"))).status).toBe(400);
    expect((await GET(request("GET", undefined, `?resource=deal-amounts&ids=${Array.from({ length: 51 }, (_, i) => i + 1).join(",")}`))).status).toBe(400);
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("writes a planned close date at Istanbul midnight and verifies it by timestamp", async () => {
    mocks.read.mockResolvedValue([{ id: "1", properties: { closedate: "2027-01-01T00:00:00+03:00" } }]);
    expect((await PATCH(request("PATCH", dealChange("closedate", "2027-01-01")))).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith("deals", [{ id: "1", properties: { closedate: "2026-12-31T21:00:00.000Z" } }]);
    mocks.read.mockResolvedValue([{ id: "1", properties: { closedate: "2026-12-31T00:00:00Z" } }]);
    expect((await PATCH(request("PATCH", dealChange("closedate", "2027-01-01")))).status).toBe(503);
  });

  it("accepts today as an overdue-date correction, based on the Istanbul day", async () => {
    vi.setSystemTime(new Date("2026-11-30T21:00:00Z"));
    mocks.read.mockResolvedValue([{ id: "1", properties: { closedate: "2026-11-30T21:00:00.000Z" } }]);
    expect((await PATCH(request("PATCH", dealChange("closedate", "2026-12-01")))).status).toBe(200);
    expect((await PATCH(request("PATCH", dealChange("closedate", "2026-11-30")))).status).toBe(400);
  });

  it.each(["2026-11-30", "2027-02-29", "2027-04-31", "2027-13-01", "2027-01-01T12:00:00Z", "not-a-date"])("rejects an overdue, invalid or ambiguous close date: %s", async value => {
    expect((await PATCH(request("PATCH", dealChange("closedate", value)))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("assigns only active owners and verifies the assigned owner", async () => {
    mocks.read.mockResolvedValue([{ id: "1", properties: { hubspot_owner_id: "42" } }]);
    expect((await PATCH(request("PATCH", dealChange("hubspot_owner_id", "42")))).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith("deals", [{ id: "1", properties: { hubspot_owner_id: "42" } }]);
    mocks.update.mockClear();
    expect((await PATCH(request("PATCH", dealChange("hubspot_owner_id", "archived")))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
    mocks.read.mockResolvedValue([{ id: "1", properties: { hubspot_owner_id: "43" } }]);
    expect((await PATCH(request("PATCH", dealChange("hubspot_owner_id", "42")))).status).toBe(503);
  });

  it.each(["1250.50", "-25.75"])("writes native-currency amount %s, leaving converted reporting fields to HubSpot", async value => {
    mocks.read.mockResolvedValueOnce([{ id: "1", properties: { deal_currency_code: "EUR" } }])
      .mockResolvedValueOnce([{ id: "1", properties: { amount: String(Number(value)), deal_currency_code: "EUR" } }]);
    expect((await PATCH(request("PATCH", dealChange("amount", value, "EUR")))).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith("deals", [{ id: "1", properties: { amount: String(Number(value)) } }]);
    expect(mocks.read).toHaveBeenLastCalledWith("deals", ["1"], ["amount", "deal_currency_code"]);
  });

  it.each(["0", "-0.00", "NaN", "Infinity", "1,000", "1e9"])("rejects invalid or zero amount %s before any write", async value => {
    expect((await PATCH(request("PATCH", dealChange("amount", value, "USD")))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects a missing currency and prevents writing converted USD fields", async () => {
    expect((await PATCH(request("PATCH", dealChange("amount", "10")))).status).toBe(400);
    expect((await PATCH(request("PATCH", dealChange("amount_in_home_currency", "10", "USD")))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("blocks mixed or changed currencies, and missing deals before the first bulk amount write", async () => {
    const body = { ...dealChange("amount", "10", "USD"), records: [{ objectType: "Deal", id: "1" }, { objectType: "Deal", id: "2" }] };
    mocks.read.mockResolvedValue([{ id: "1", properties: { deal_currency_code: "USD" } }, { id: "2", properties: { deal_currency_code: "EUR" } }]);
    expect((await PATCH(request("PATCH", body))).status).toBe(409);
    mocks.read.mockResolvedValue([{ id: "1", properties: { deal_currency_code: "USD" } }]);
    expect((await PATCH(request("PATCH", body))).status).toBe(409);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("verifies every amount and currency after a successful bulk update", async () => {
    const body = { ...dealChange("amount", "10", "TRY"), records: [{ objectType: "Deal", id: "1" }, { objectType: "Deal", id: "2" }] };
    const records = [{ id: "1", properties: { deal_currency_code: "TRY", amount: "10.00" } }, { id: "2", properties: { deal_currency_code: "TRY", amount: "10" } }];
    mocks.read.mockResolvedValue(records);
    expect((await PATCH(request("PATCH", body))).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith("deals", [{ id: "1", properties: { amount: "10" } }, { id: "2", properties: { amount: "10" } }]);
    mocks.read.mockResolvedValueOnce(records).mockResolvedValueOnce([records[0]]);
    expect((await PATCH(request("PATCH", body))).status).toBe(503);
    mocks.read.mockResolvedValueOnce(records).mockResolvedValueOnce([records[0], { ...records[1], properties: { ...records[1].properties, amount: "0" } }]);
    expect((await PATCH(request("PATCH", body))).status).toBe(503);
    mocks.read.mockResolvedValueOnce(records).mockResolvedValueOnce([records[0], { ...records[1], properties: { ...records[1].properties, deal_currency_code: "USD" } }]);
    expect((await PATCH(request("PATCH", body))).status).toBe(503);
  });

  it.each(["closedate", "hubspot_owner_id", "amount"])("restricts %s to Deal records and rejects read-only catalog fields", async property => {
    const value = property === "closedate" ? "2027-01-01" : property === "amount" ? "10" : "42";
    const body = dealChange(property, value, property === "amount" ? "USD" : undefined);
    expect((await PATCH(request("PATCH", { ...body, records: [{ objectType: "Invoice", id: "1" }] }))).status).toBe(400);
    expect((await PATCH(request("PATCH", { ...body, values: [value, value] }))).status).toBe(400);
    mocks.read.mockResolvedValue([{ id: "1", properties: { deal_currency_code: "USD" } }]);
    mocks.catalog.mockResolvedValue(operationalProperties.map(p => ({ ...p, modificationMetadata: { readOnlyValue: true } })));
    expect((await PATCH(request("PATCH", body))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
