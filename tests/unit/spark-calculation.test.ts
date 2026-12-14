// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { read, utils, write, type WorkBook } from "xlsx";
import Dashboard from "@/app/spark/Dashboard";
import SparkLayout from "@/app/spark/layout";
import { collectSparkData } from "@/lib/spark/collector";
import { executeSparkChatQuery } from "@/lib/spark/chat";
import { compactContext } from "@/lib/spark/chatContext";
import { SPARK_CHAT_KNOWLEDGE, type SparkObjectType } from "@/lib/spark/chatKnowledge";
import type { fetchHubSpotData, HubSpotObject, StageMap } from "@/lib/spark/hubspot";

const mocks = vi.hoisted(() => ({
  plan: vi.fn(), report: vi.fn(), download: vi.fn(), request: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/app/spark/SystemStatus", () => ({ SystemStatus: () => null }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("xlsx", async original => ({ ...await original<typeof import("xlsx")>(), writeFile: mocks.download }));
vi.mock("@/lib/spark/cache", () => ({ getSparkReport: mocks.report, getBackupReport: async () => null }));
vi.mock("@/lib/services/llmService", () => ({ generateChatResponse: mocks.plan, LlmApiError: class extends Error {} }));
vi.mock("@/lib/spark/budget", () => ({
  fetchAnnualTarget: async (year: number) => {
    if (year === 2026) return 1000;
    throw new Error("Hedef tanımlı değil");
  },
}));
vi.mock("@/lib/spark/hubspot", async original => ({
  ...await original<typeof import("@/lib/spark/hubspot")>(),
  fetchHubSpotObjects: async (type: SparkObjectType) => hubspot[type],
  fetchHubSpotPropertyCatalog: async (type: SparkObjectType) => [
    ...SPARK_CHAT_KNOWLEDGE.objects[type].requiredProperties.filter(name => name !== "status").map(name => ({ name, label: name })),
    { name: "status", label: "status", options: [{ value: "Cancelled" }, { value: "Invoiced" }] },
  ],
  fetchHubSpotOwners: async () => new Map(),
  fetchHubSpotStages: async () => stages,
  fetchHubSpotObjectsByIds: async () => [],
  fetchHubSpotAssociations: async (_type: string, ids: string[]) => new Map(ids.map(id => [id, []])),
}));

// One set of source rows for the collector, dashboard, both downloads and assistant.
const now = new Date("2026-12-30T12:00:00Z");
const stages: StageMap = new Map([
  ["open", { label: "Aktif", probability: .2, isClosed: false, displayOrder: 0, pipelineLabel: "Sales" }],
]);
const row = (id: string, props: Record<string, string>): HubSpotObject => ({
  id, properties: { country: "Turkiye", revenue_type: "License", ereteam_domain: "Enterprise Planning (EP)", ...props },
});
const invoice = (id: string, amount: string, props: Record<string, string> = {}) => row(id, {
  hs_invoice_date: "2026-12-12", hs_amount_billed_in_company_currency: amount, status: "Invoiced", ...props,
});
const order = (name: string, date: string, amount: string) => row(name, {
  hs_order_name: name, hs_pipeline_stage: "open", hs_processed_date: date, hs_homecurrency_amount: amount,
});
const deal = (id: string, date: string, amount: string, weighted: string) => row(id, {
  dealstage: "open", dealtype: "newbusiness", createdate: "2026-12-29", closedate: date,
  amount_in_home_currency: amount, hs_projected_amount_in_home_currency: weighted,
});
const invoices = [invoice("i1", "100"), invoice("i2", "500", { country: "USA" }), invoice("i3", "999", { status: "Cancelled" })];
const orders = [
  order("Kasım kaydı", "2026-11-05", "220"), order("Gecikmiş kayıt", "2026-12-04", "120"),
  order("Aralık sonu", "2026-12-31T20:59:59Z", "40"), order("Ocak başı", "2026-12-31T21:00:00Z", "150"),
];
const hubspot: Awaited<ReturnType<typeof fetchHubSpotData>> = {
  invoices, orders, deals: [deal("d1", "2026-12-30", "200", "20"), deal("d2", "2027-01-02", "700", "144")],
  dealStages: stages, orderStages: stages, ownerMap: new Map(), invoiceCancelledValue: "Cancelled",
  invoiceDeals: new Map(invoices.map(r => [r.id, []])), orderDeals: new Map(orders.map(r => [r.id, []])),
};
const snapshot = (reportYear: number) => collectSparkData(now, { reportYear, hubspot });
const ask = (question: string) => executeSparkChatQuery(question, "fixture");
let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal("fetch", mocks.request);
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.scrollTo = vi.fn();
  mocks.report.mockImplementation(async year => ({ snapshot: await snapshot(year) }));
  mocks.plan.mockResolvedValue(JSON.stringify({ object: "orders", responseType: "records", title: "Açık siparişler", limit: 1 }));
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function render(year = 2026) {
  const report = await snapshot(year);
  act(() => root.render(createElement(SparkLayout, null, createElement(Dashboard, {
    ...report, availableYears: [2026, 2027], liveYear: 2026, reportMode: year === 2026 ? "current" : "planning",
  }))));
}
function button(label: string) {
  const buttons = Array.from(container.querySelectorAll("button"));
  const found = buttons.find(b => b.textContent === label || b.getAttribute("aria-label") === label)
    ?? buttons.find(b => b.textContent?.includes(label) || b.getAttribute("aria-label")?.startsWith(label));
  if (!found) throw new Error(label);
  return found;
}
function select(...labels: string[]) {
  for (const label of labels) act(() => button(label).click());
}
const detail = () => container.querySelector('[aria-modal="true"]')!.textContent;
async function download() {
  await act(async () => { button("Excel indir").click(); });
  const workbook = mocks.download.mock.calls[0][0] as WorkBook;
  const file = read(write(workbook, { type: "array", bookType: "xlsx" }), { type: "array" });
  expect(file.SheetNames).toEqual(["Kayıtlar", "Kapsam"]);
  return {
    values: utils.sheet_to_json(file.Sheets["Kayıtlar"]),
    metadata: utils.sheet_to_json(file.Sheets["Kapsam"], { header: 1 }),
  };
}

it("keeps the company denominator and annual forecast rule in the filtered card, detail, assistant and Excel", async () => {
  await render();
  select("TR", "EP", "Lisans", "Nasıl hesaplanır?");
  const period = "1 Oca 2026 – 31 Ara 2026";
  const scope = "TR · EP · Lisans";
  const rule = "Seçili kapsamın katkısı = kapsamdaki tutar / yıllık şirket hedefi.";
  expect(container.textContent).toContain(period);
  expect(container.textContent).toContain(rule);
  expect(button("Forecast coverage").textContent).toContain("$500");
  select("Forecast coverage");
  for (const label of [period, scope, rule, "$500.00"]) expect(detail()).toContain(label);
  const answer = await ask("Türkiye EP lisans forecast coverage yüzde kaç?");
  expect(answer).toMatchObject({ kind: "text", text: expect.stringContaining("%50"), source: "dashboard_snapshot" });
  for (const label of [period, scope, rule]) expect(answer.interpretation).toContain(label);
  const input = container.querySelector<HTMLInputElement>('[aria-label="Kayıtlarda ara"]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Gecikmiş");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(detail()).toContain("Arama “Gecikmiş”");
  const { values, metadata } = await download();
  expect(values).toMatchObject([{ "Kayıt": "Gecikmiş kayıt", "Hesaplama katkısı (USD)": 120 }]);
  expect(metadata).toEqual(expect.arrayContaining([
    ["Kapsam", scope], ["Dönem (İstanbul)", period], ["Detay filtreleri", "Arama “Gecikmiş”"],
    ["Yıllık şirket hedefi (USD)", 1000], ["Kapsamdaki kayıt sayısı", 5], ["Excel’e aktarılan kayıt", 1],
    ["Aktarılan satırların katkısı (USD)", 120],
  ]));
  expect(JSON.stringify(metadata)).toContain(rule);
});

it("uses creation dates across close years for weekly activity and keeps monthly detail independent of overview", async () => {
  await render();
  select("TR", "EP", "Lisans", "Yeni pipeline");
  for (const label of ["Tüm kapanış yılları", "30 Ara 2026 15:00", "$900.00", "New Business"]) expect(detail()).toContain(label);
  select("Kapat", "Q4 açık orderları");
  for (const label of ["Tüm şirket", "1 Eki 2026 – 31 Ara 2026", "$380.00", "Plan tarihi geçenler"]) expect(detail()).toContain(label);
  select("Kapat", "Ara faturaları");
  for (const label of ["Tüm şirket", "1 Ara 2026 – 31 Ara 2026", "$600.00", "İptaller hariçtir"]) expect(detail()).toContain(label);
});

it("keeps the new Istanbul year and a missing planning target explicit without a fictitious denominator", async () => {
  await render(2027);
  select("Forecast coverage");
  for (const label of ["1 Oca 2027 – 31 Ara 2027", "$294.00", "Yıllık hedef tanımlı değil"]) expect(detail()).toContain(label);
  const { metadata } = await download();
  expect(JSON.stringify(metadata)).not.toContain("Yıllık şirket hedefi (USD)");
  expect(JSON.stringify(metadata)).toContain("Yıllık hedef tanımlı değil");
  expect(await ask("2027 forecast coverage yüzde kaç?")).toMatchObject({
    text: expect.stringContaining("tanımlı değil"), interpretation: expect.stringContaining("1 Oca 2027 – 31 Ara 2027"),
  });
});

it.each(["garanti", "beklenen"])("labels both cutoffs in %s gelir and only includes arrears from the selected month", async metric => {
  const answer = await ask("Bu ay Türkiye " + metric + " gelir ne kadar?");
  expect(answer).toMatchObject({ kind: "breakdown", summary: expect.stringContaining("$260.00") });
  for (const label of ["1 Ara 2026 – 30 Ara 2026", "1 Ara 2026 – 31 Ara 2026", "Türkiye", "Plan tarihi geçenler"]) {
    expect(answer.interpretation).toContain(label);
  }
});

it("keeps the independent assistant scope with its limited Excel rows and out of model history", async () => {
  const question = "Bu ay beklenen faturaların detaylarını göster";
  const result = await ask(question);
  expect(result).toMatchObject({ kind: "records", totalRecords: 2, shownRecords: 1 });
  expect(result.interpretation).toContain("Planlanan fatura tarihi 1 Ara 2026 – 31 Ara 2026");
  const history = JSON.stringify(compactContext([{ question, result }]));
  expect(history).not.toMatch(/Gecikmiş kayıt|Aralık sonu|Planlanan fatura tarihi|calculation/);
  mocks.request.mockResolvedValue({ ok: true, status: 200, json: async () => result });
  await render();
  select("TR", "EP", "Lisans", "Veriye sor");
  await act(async () => { button(question).click(); });
  const { metadata, values } = await download();
  expect(values).toHaveLength(1);
  expect(metadata).toEqual(expect.arrayContaining([
    ["Kapsam", "Tüm şirket"], ["Kapsamdaki kayıt sayısı", 2], ["Excel’e aktarılan kayıt", 1],
    ["Dönem (İstanbul)", "Planlanan fatura tarihi 1 Ara 2026 – 31 Ara 2026"],
  ]));
  expect(JSON.stringify(metadata)).not.toContain("TR · EP · Lisans");
});

it("keeps the explanation safe in privacy mode and disables record downloads and chat", async () => {
  await render();
  select("TR", "EP", "Lisans", "Nasıl hesaplanır?", "Değerleri gizle");
  expect(container.textContent).not.toMatch(/\$|Gecikmiş kayıt|Aralık sonu/);
  expect(container.querySelector('[aria-label*="$"]')).toBeNull();
  expect(button("Forecast coverage").disabled).toBe(true);
  expect(container.querySelector('[aria-label="Veriye sor"]')).toBeNull();
  expect(mocks.download).not.toHaveBeenCalled();
});
