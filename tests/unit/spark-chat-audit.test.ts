import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { executeSparkChatQuery, sparkChatMatchesFilter } from "@/lib/spark/chat";
import { SPARK_CHAT_KNOWLEDGE, type SparkObjectType } from "@/lib/spark/chatKnowledge";
import type { HubSpotObject } from "@/lib/spark/hubspot";
import type { SparkRecord } from "@/lib/spark/types";

const mocks = vi.hoisted(() => ({
  report: vi.fn(), backup: vi.fn(), plan: vi.fn(), rows: vi.fn(), catalog: vi.fn(),
}));
vi.mock("@/lib/spark/cache", () => ({ getSparkReport: mocks.report, getBackupReport: mocks.backup }));
vi.mock("@/lib/services/llmService", () => ({ generateChatResponse: mocks.plan, LlmApiError: class extends Error {} }));
vi.mock("@/lib/spark/hubspot", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/spark/hubspot")>(),
  fetchHubSpotObjects: mocks.rows,
  fetchHubSpotPropertyCatalog: mocks.catalog,
  fetchHubSpotOwners: async () => new Map(),
  fetchHubSpotStages: async () => new Map([
    ["open", { isClosed: false, label: "Open" }], ["won", { isClosed: true, probability: 1 }],
    ["lost", { isClosed: true, probability: 0 }], ["cancel", { isClosed: false, label: "İPTAL" }],
  ]),
  fetchHubSpotAssociations: async (_type: string, ids: string[]) => new Map(ids.map(id => [id, []])),
  fetchHubSpotObjectsByIds: async () => [],
}));
const now = new Date("2026-12-12T12:00:00Z");
const ask = (question: string) => executeSparkChatQuery(question, "test");
const report = (year: number, target = 5500, ok = true) => {
  const record = (id: string, amount: number, fields: Partial<SparkRecord>): SparkRecord =>
    ({ id, name: id, amount, url: "", ...fields });
  const invoices = [record("1", 1200, { objectType: "Invoice", country: "Türkiye", revenueTypes: ["License", "Project"], domain: "Enterprise Planning (EP)" })];
  const orders = [record("1", 1900, { objectType: "Order", country: "United States", revenueTypes: ["Training"] })];
  const deals = [record("1", 4000, { objectType: "Deal", weightedAmount: 1200 })];
  return {
    snapshot: {
      data: {
        reportDate: `${year}-12-01`, generatedAt: now.toISOString(), target, ytdInvoice: 1200,
        openOrders: 1900, yearWeightedPipeline: 1200, monthlyPerformance: [{ invoices, orders, deals }],
        revenueBreakdowns: [
          { key: "country", entries: [{ key: "Turkiye", invoices: [], orders: [], deals }] },
          { key: "domain", entries: [{ key: "Data, Cloud & AI (DC&AI)", invoices: [], orders: [], deals }] },
          { key: "revenueType", entries: [{ key: "SNS", invoices: [], orders: [], deals }] },
        ],
      },
      sourceState: { budget: { ok } },
    },
  };
};
const row = (id: string, properties: HubSpotObject["properties"]): HubSpotObject => ({ id, properties });
const invoice = (id: string, amount: string, country?: string, date = "2026-12-12") =>
  row(id, { country, hs_invoice_date: date, hs_amount_billed_in_company_currency: amount });
const order = (id: string, amount: string, country?: string, stage = "open", date = "2026-12-28") =>
  row(id, { country, hs_processed_date: date, hs_homecurrency_amount: amount, hs_pipeline_stage: stage });
const plan = (object: SparkObjectType, filters: unknown[] = []) => JSON.stringify({
  object, title: "Test", responseType: "metric", aggregate: { operation: "sum", property: "amount" }, filters,
});
const fixture = (invoices: HubSpotObject[], orders: HubSpotObject[]) =>
  mocks.rows.mockImplementation(async type => type === "invoices" ? invoices : orders);
beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  mocks.report.mockImplementation(async year => report(year));
  mocks.backup.mockResolvedValue(null);
  mocks.plan.mockResolvedValue(plan("invoices"));
  mocks.catalog.mockImplementation(async (type: SparkObjectType) => [
    ...SPARK_CHAT_KNOWLEDGE.objects[type].requiredProperties.filter(name => name !== "status").map(name => ({ name, label: name })),
    { name: "status", label: "status", options: [{ value: "cancelled" }, { value: "invoiced" }] },
    { name: "hs_invoice_status", label: "Invoice status" },
  ]);
});
afterEach(() => vi.useRealTimers());

describe("Spark annual report answers", () => {
  it.each([2025, 2026, 2027])("uses only %i for the target and forecast", async year => {
    mocks.report.mockImplementation(async requested => report(requested, requested));
    const target = await ask(`${year} yıllık hedefimiz nedir?`);
    expect(target).toMatchObject({ kind: "text", title: expect.stringContaining(String(year)),
      text: expect.stringContaining(`$2,0${year % 100}.00`) });
    const forecast = await ask(`${year} yılı toplam forecast ne kadar?`);
    expect(forecast).toMatchObject({ kind: "text", title: expect.stringContaining(String(year)), text: expect.stringContaining("$4,300.00") });
    expect(mocks.report.mock.calls).toEqual([[year], [year]]);
    expect(mocks.plan).not.toHaveBeenCalled();
    expect(mocks.rows).not.toHaveBeenCalled();
  });

  it("distinguishes missing reports and only uses a matching backup year", async () => {
    mocks.report.mockResolvedValue(null);
    expect(await ask("2024 yıllık hedefimiz nedir?")).toMatchObject({ text: "2024 raporu bulunamadı." });
    mocks.backup.mockResolvedValue(report(2026));
    expect(await ask("2027 toplam forecast nedir?")).toMatchObject({ text: "2027 raporu bulunamadı." });
    mocks.report.mockRejectedValue(new Error("offline"));
    expect(await ask("2026 toplam forecast nedir?")).toMatchObject({ text: expect.stringContaining("$4,300.00") });
    expect(mocks.backup).toHaveBeenLastCalledWith(2026);
  });

  it.each([
    ["Türkiye", "%43,6"], ["ABD", "%34,5"], ["Tüm şirket", "%78,2"],
    ["Türkiye lisans", "%43,6"], ["EP lisans", "%21,8"], ["DC&AI", "%21,8"], ["Veri", "%21,8"], ["Finans", "%21,8"], ["ABD servis", "%34,5"],
  ])("matches overview filters and company denominator for %s", async (scope, ratio) => {
    const result = await ask(`${scope} forecast coverage yüzde kaç?`);
    expect(result).toMatchObject({ kind: "text", text: expect.stringContaining(ratio) });
    if (scope !== "Tüm şirket") expect(result).toMatchObject({ text: expect.stringContaining("Şirket hedefine katkı") });
  });

  it.each(["Owner bazında", "Vendor IBM", "Almanya", "Türkiye ve ABD", "Mart 2026", "2026 ve 2027"])("refuses unsupported scope %s", async scope => {
    expect(await ask(`${scope} forecast coverage yüzde kaç?`)).toMatchObject({ text: expect.stringContaining("desteklenmiyor") });
    expect(mocks.report).not.toHaveBeenCalled();
  });

  it.each(["Yıllık hedefimiz nedir?", "Hedefe ne kadar kalan var?", "Garanti revenue coverage", "Forecast coverage"])("suppresses unavailable target and ratios for %s", async question => {
    for (const snapshot of [report(2027, 0), report(2027, 100, false), report(2027, Number.NaN)]) {
      mocks.report.mockResolvedValue(snapshot);
      const result = await ask(`2027 ${question}`);
      expect(result).toMatchObject({ kind: "text", text: expect.stringContaining("$4,300.00") });
      expect(result).toMatchObject({ text: expect.stringContaining("hesaplanamıyor") });
      expect(result).toMatchObject({ text: expect.not.stringMatching(/%|\$0\.00|\$100\.00/) });
    }
  });
});

describe("Spark live calculations on generated fixtures", () => {
  it.each([["aktif", 10], ["won", 20], ["lost", 30]] as const)("keeps %s pipeline separate and caps closed outcomes at today", async (scope, value) => {
    const deal = (stage: string, amount: string, date: string) => row(stage + amount,
      { dealstage: stage, amount_in_home_currency: amount, closedate: date, createdate: "2025-01-01" });
    mocks.rows.mockResolvedValue([deal("open", "10", "2026-12-25"), deal("won", "20", "2026-12-12"),
      deal("lost", "30", "2026-12-11"), deal("won", "40", "2026-12-15"), deal("lost", "50", "2026-12-16")]);
    mocks.plan.mockResolvedValue(plan("deals", [{ property: "_is_open", operator: "eq", value: "true" },
      { property: "createdate", operator: "gte", value: "2026-12-01" }]));
    expect(await ask(`Bu ay ${scope} pipeline ne kadar?`)).toMatchObject({ kind: "metric", value, recordCount: 1 });
  });

  it.each(["Bu ay garanti gelir", "Bu ay beklenen gelir", "Aralık 2026 garanti gelir ne kadar?"])("uses identical current-month windows for %s", async question => {
    fixture([invoice("1", "100"), invoice("2", "500", "TR", "2026-12-13")],
      [order("1", "200"), order("2", "50", "TR", "cancel"), order("3", "30", "TR", "open", "2026-12-31T21:00:00Z")]);
    const result = await ask(question);
    expect(result).toMatchObject({ kind: "breakdown", summary: expect.stringContaining("$300.00"), recordCount: 2 });
    expect(result).toMatchObject({ interpretation: expect.stringMatching(/12 Ara 2026.*31 Ara 2026/) });
  });

  it("does not widen an explicit single day on the first of the month", async () => {
    vi.setSystemTime(new Date("2026-12-01T12:00:00Z"));
    fixture([invoice("1", "100", "TR", "2026-12-01")], [order("1", "200", "USA")]);
    const result = await ask("Bugün garanti gelir ne kadar?");
    expect(result).toMatchObject({ kind: "breakdown", summary: expect.stringContaining("gelir $100.00"), recordCount: 1 });
  });

  it("keeps both month windows and the composite on a follow-up grouping", async () => {
    fixture([invoice("1", "100", "TR")], [order("1", "200", "USA")]);
    const question = "Bu ay garanti gelir ne kadar?";
    const initial = await ask(question);
    if (initial.kind !== "breakdown") throw new Error("Missing composite");
    const result = await executeSparkChatQuery("Peki ülke bazında?", "test", [{
      question, result: { kind: "breakdown", title: initial.title, value: "", recordCount: 2, queryContext: initial.queryContext },
    }]);
    expect(result).toMatchObject({ kind: "breakdown", groupLabel: "Ülke", summary: expect.stringContaining("$300.00"),
      items: [{ label: "Türkiye", value: 100 }, { label: "ABD", value: 200 }] });
  });

  it("merges country groups, explicit blanks and aliases without double-counting", async () => {
    fixture([invoice("1", "100", "Türkiye"), invoice("2", "", undefined)],
      [order("1", "200", "USA"), order("2", "0", "TR")]);
    const result = await ask("Aralık ayı ülke bazında garanti gelir ne kadar?");
    expect(result).toMatchObject({ groupLabel: "Ülke", summary: expect.stringContaining("$300.00"), recordCount: 4,
      queryContext: { groupBy: "country", metricKind: "guaranteed_revenue" },
      items: [
        { label: "Türkiye", value: 100, recordCount: 2 }, { label: "Belirtilmemiş", value: 0, recordCount: 1 },
        { label: "ABD", value: 200, recordCount: 1 },
      ] });
  });

  it("keeps multi-valued groups separate from the unique grand total", async () => {
    fixture([row("1", { ...invoice("1", "100").properties, revenue_type: "License;Project" })],
      [row("2", { ...order("2", "200").properties, revenue_type: "Project" })]);
    const result = await ask("Bu ay revenue type bazında beklenen gelir");
    expect(result).toMatchObject({ summary: expect.stringContaining("$300.00"), recordCount: 2,
      items: [{ label: "License", value: 100 }, { label: "Project", value: 300 }] });
  });

  it("merges spelling variants across multi-select vendor groups", async () => {
    fixture([row("1", { ...invoice("1", "100").properties, vendor_name: "Datarobot" })],
      [row("2", { ...order("2", "200").properties, vendor_name: "DataRobot" })]);
    const result = await ask("Bu ay vendor bazında beklenen gelir");
    expect(result).toMatchObject({ items: [{ label: "Datarobot", value: 300, recordCount: 2 }] });
  });

  it.each(["stage", "ürün", "Türkiye stage"])("explains unsupported combined revenue grouped by %s", async dimension => {
    const result = await ask(`Bu ay ${dimension} bazında garanti gelir`);
    expect(result).toMatchObject({ kind: "text", text: expect.stringContaining("desteklenmiyor") });
    expect(mocks.rows).not.toHaveBeenCalled();
  });

  it.each(["Vadesi geçmiş faturalar", "Vade tarihi geçen faturalar"])("selects valid %s, ignoring planner status filters", async question => {
    const dates = ["2026-12-11", "2026-12-12", "2026-12-13", undefined, "", "2026-02-30", "2026-12-11T21:00:00Z", "2026-12-11T20:59:59.000Z"];
    mocks.rows.mockResolvedValue(dates.map((date, i) => row(String(i), { hs_due_date: date, hs_invoice_status: i ? "open" : "paid" })));
    mocks.plan.mockResolvedValue(plan("invoices", [
      { property: "hs_invoice_status", operator: "neq", value: "paid" },
      { property: "hs_invoice_date", operator: "gte", value: "2026-12-01" },
    ]));
    const result = await ask(question);
    expect(result).toMatchObject({ kind: "records", title: "Vade tarihi geçen faturalar", totalRecords: 2,
      records: [{ id: "0" }, { id: "7" }], interpretation: expect.stringContaining("12 Ara 2026 öncesi") });
  });

  it.each(["", " ", "abc", "2026-02-30", "2026-02-03T99:99:00Z", "00000"])("excludes invalid due date '%s' from bounds", date => {
    expect(sparkChatMatchesFilter({ hs_due_date: date }, { property: "hs_due_date", operator: "lt", value: "2026-12-12" })).toBe(false);
  });

  it("counts blank, zero and negative amounts consistently in sums and averages", async () => {
    mocks.rows.mockResolvedValue(["", "  ", "0", "-8", "13"].map((value, i) => invoice(String(i), value)));
    expect(await ask("Faturaların toplamı ne kadar?")).toMatchObject({ kind: "metric", value: 5, recordCount: 5 });
    expect(await ask("Ortalama fatura tutarı")).toMatchObject({ kind: "metric", value: 1, recordCount: 5 });
  });

  it("stops totals with the full invalid row count across groups and sources", async () => {
    fixture([invoice("1", "1,000", "Türkiye"), invoice("2", "500", "USA"), invoice("3", "abc")],
      [order("1", "Infinity", "USA")]);
    expect(await ask("Ülke bazında fatura toplamı")).toMatchObject({ kind: "text", text: expect.stringContaining("2 kayıtta") });
    const result = await ask("Bu ay ülke bazında beklenen gelir");
    expect(result).toMatchObject({ kind: "text", text: expect.stringContaining("3 kayıtta") });
    expect(JSON.stringify(result)).not.toMatch(/1,000|500|Infinity/);
  });
});
