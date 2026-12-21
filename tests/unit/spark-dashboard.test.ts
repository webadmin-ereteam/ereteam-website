// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Dashboard from "@/app/spark/Dashboard";
import SparkLayout from "@/app/spark/layout";
import type { SparkData, SparkRecord } from "@/lib/spark/types";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/app/spark/SystemStatus", () => ({ SystemStatus: () => null }));
vi.mock("next/image", () => ({ default: () => null }));

const row = (id: string, objectType: SparkRecord["objectType"], amount: number): SparkRecord =>
  ({ id, name: id, objectType, amount, url: "/" + id });
const order = row("Sipariş", "Order", 200);
const invoice = row("Fatura", "Invoice", 1600);
const deal = { ...row("İş", "Deal", 5000), date: "2026-11-20", weightedAmount: 2500 };
const report: SparkData = {
  generatedAt: "2026-12-12T11:05:00Z", reportDate: "2026-12-12", periodStart: "2026-12-05", periodEnd: "2026-12-12",
  target: 5500, ytdInvoice: 1600, openOrders: 200, pipeline: 5000, weightedForecast: 2500, yearWeightedPipeline: 2500,
  activeDeals: 1, weeklyNewPipeline: 0, weeklyNewDeals: [], weeklyWon: [], weeklyLost: [], currentMonthOpenDeals: [],
  monthInvoices: [], monthOrders: [], monthlyInvoiceTrend: [], monthExpected: 0, monthInvoice: 0,
  scenarioDeals: [{ ...deal, sharedCommitment: false, committedAmount: 0 }],
  monthlyPerformance: [
    { month: 11, label: "Kasım", invoices: [invoice], orders: [order], deals: [deal], weightedPipeline: 2500 },
    { month: 12, label: "Aralık", invoices: [], orders: [], deals: [], weightedPipeline: 0 },
  ],
  stageFunnel: [], hygiene: [], revenueBreakdowns: [],
  newBusiness: { invoices: [], orders: [], sameYearDeals: [], sameYearInvoices: [], sameYearOrders: [] },
};

let root: Root;
let container: HTMLDivElement;
function render(data = report, budgetOk = true) {
  const year = Number(data.reportDate.slice(0, 4));
  act(() => root.render(createElement(SparkLayout, null, createElement(Dashboard, {
    key: year, data, availableYears: [2026, 2027], liveYear: 2026, reportMode: year === 2026 ? "current" : "planning",
    sourceState: { hubspot: { ok: true }, budget: { ok: budgetOk } },
  }))));
}
function button(text: string) {
  const match = Array.from(container.querySelectorAll("button"))
    .find((element) => element.textContent?.includes(text) || element.getAttribute("aria-label") === text);
  if (!match) throw new Error("Button not found " + text);
  return match;
}
function click(text: string) {
  act(() => button(text).click());
}
function type(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.scrollTo = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it("keeps every remounted year masked until the user reveals values", () => {
  render();
  click("Değerleri gizle");
  for (const reportDate of ["2027-01-01", "2026-12-12", "2027-01-01"]) {
    render({ ...report, reportDate });
    expect(container.textContent).not.toContain("$");
    expect(container.querySelector('[aria-label*="$"]')).toBeNull();
    expect(container.querySelector('[aria-label="Veriye sor"]')).toBeNull();
  }
  click("Değerleri göster");
  expect(container.textContent).toContain("$");
});

it("links past order totals and explains remaining target and forecast separately", () => {
  render();
  expect(container.querySelector('[aria-label*="Kasım açık orderları"]')?.getAttribute("aria-label")).toContain("$200");
  click("Hedefe kalan");
  const dialog = container.querySelector('[role="dialog"]')!;
  expect(dialog.textContent).toContain("$5,500.00 hedef − $1,800.00 garanti = $3,700.00");
  expect(dialog.textContent).toContain("$1,800.00 garanti + $2,500.00 ağırlıklı fırsat = $4,300.00");
  click("Özet ve filtreler");
  expect(dialog.querySelector("#spark-record-filters")?.hasAttribute("hidden")).toBe(true);
  expect(dialog.querySelectorAll("tbody tr")).toHaveLength(3);
  click("Kapat");
  expect(container.querySelector('[role="dialog"]')).toBeNull();
});

it("uses a net chart for negative adjustments instead of 100% for positive groups", () => {
  const entries = [100, -20].map((value, index) => ({
    key: String(index), label: "Grup " + index, invoices: [row("Fatura " + index, "Invoice", value)],
    orders: [], deals: [], weightedPipeline: 0,
  }));
  render({ ...report, revenueBreakdowns: [{ key: "country", label: "Ülke", multiValue: false, entries }] });
  const section = container.querySelector("#breakdowns")!;
  expect(section.textContent).toContain("Net $80.00");
  expect(section.textContent).toContain("-$20.00");
  expect(section.textContent).not.toContain("%100");
});

it("restores a third year after splitting, allocating all or resetting the scenario", () => {
  render();
  click("Senaryo oluştur");
  act(() => container.querySelector<HTMLInputElement>('#pipeline-scenario input[type="checkbox"]')!.click());
  click("Yıl ekle");
  const third = () => container.querySelector<HTMLInputElement>('input[aria-label="İş 2028 ek fatura tutarı USD"]')!;
  type(third(), "250");
  for (const action of ["İki yıla eşit böl · 2026 ve 2027", "Tamamı 2026", "Sıfırla"]) {
    click(action);
    expect(third()?.value).not.toBe("250");
    click("Geri al");
    expect(third().value).toBe("250");
  }
});

it("verifies the visible planning year timestamp and target source after refresh", async () => {
  const planning = { ...report, reportDate: "2027-01-01" };
  const generatedAt = "2026-12-12T11:08:00Z";
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: true, status: 200, json: async () => ({ refreshed: true, generatedAt, sources: { budget: { ok: true } } }),
  }));
  render(planning);
  await act(async () => { button("Veriyi yenile").click(); });
  expect(router.refresh).toHaveBeenCalledOnce();
  expect(container.textContent).not.toContain("Güncellendi");
  render({ ...planning, generatedAt }, false);
  expect(container.textContent).toContain("Güncellendi · Hedef okunamadı");
  expect(container.textContent).not.toContain("Hedefe kalan");
});

it("returns focus to the data assistant launcher on Escape without clearing the question", () => {
  render();
  const launcher = button("Veriye sor");
  act(() => launcher.click());
  const input = () => container.querySelector<HTMLInputElement>('input[aria-label="Sorunuz"]')!;
  type(input(), "Peki geçen ay?");
  act(() => {
    input().focus();
    input().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(launcher.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(launcher);
  act(() => launcher.click());
  expect(input().value).toBe("Peki geçen ay?");
});

it("keeps conflicted and failed rows in the editor after a partial update", async () => {
  const label = "Invoice status Paid değil";
  const records = ["1", "2", "3"].map((id) => ({
    ...row(id, "Invoice", 100), invoiceStatus: "open", issues: [label],
  }));
  const request = vi.fn().mockResolvedValue({
    ok: true, status: 200, json: async () => ({ updated: [records[0]], conflicts: [records[1]], failed: [records[2]] }),
  });
  vi.stubGlobal("fetch", request);
  render({ ...report, hygiene: [{ key: "invoice-status-not-paid", label, records }] });
  click(label);
  act(() => container.querySelector<HTMLInputElement>('[role="dialog"] label input[type="checkbox"]')!.click());
  await act(async () => { button("Seçilenleri Paid yap").click(); });
  expect(request).toHaveBeenCalledOnce();
  expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
    reportYear: 2026, records: records.map(({ id }) => ({ objectType: "Invoice", id, expectedStatus: "open" })),
  });
  const dialog = container.querySelector('[role="dialog"]')!;
  expect(dialog.querySelectorAll("tbody tr")).toHaveLength(2);
  expect(dialog.querySelector('a[href="/1"]')).toBeNull();
  expect(dialog.querySelector('[role="status"]')?.textContent).toContain("Güncellendi (1) 1");
  expect(dialog.querySelector('[role="status"]')?.textContent).toContain("raporu yenileyin (1) 2");
  expect(dialog.querySelector('[role="status"]')?.textContent).toContain("doğrulanamadı (1) 3");
});

it("preserves the planning year on an expired manual refresh", async () => {
  window.history.replaceState({}, "", "/spark?year=2027");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 401 }));
  render({ ...report, reportDate: "2027-01-01" });
  await act(async () => { button("Veriyi yenile").click(); });
  expect(router.push).toHaveBeenCalledWith("/spark/login?next=%2Fspark%3Fyear%3D2027");
  window.history.replaceState({}, "", "/");
});

it("compares separate A/B drafts with the same baseline and hides both in privacy mode", () => {
  render();
  click("Senaryo oluştur");
  act(() => container.querySelector<HTMLInputElement>('#pipeline-scenario input[type="checkbox"]')!.click());
  click("Tamamı 2026");
  click("B’ye kopyala");
  click("İki yıla eşit böl");
  const comparison = () => container.querySelector('[aria-label="Senaryo karşılaştırması"]');
  expect(comparison()?.querySelector("tbody tr")?.textContent).toContain("$6,800.00$4,300.00-$2,500.00");
  expect(comparison()?.textContent).toContain("2027 ek gelir$0.00$2,500.00+$2,500.00");
  type(container.querySelector<HTMLInputElement>('input[aria-label="İş 2026 ek fatura tutarı USD"]')!, "6000");
  expect(container.querySelector('#pipeline-scenario')?.textContent).toContain("Senaryo B · 1 geçersiz");
  expect(comparison()?.querySelector("tbody tr")?.textContent).toContain("$6,800.00$1,800.00");
  click("İki yıla eşit böl");
  click("Senaryo A");
  expect(container.querySelector<HTMLInputElement>('input[aria-label="İş 2026 ek fatura tutarı USD"]')!.value).toBe("5000");
  click("Değerleri gizle");
  expect(comparison()).toBeNull();
  click("Değerleri göster");
  render(report, false);
  expect(comparison()?.textContent).not.toContain("Hedefe kalan");
  expect(comparison()?.textContent).toContain("$4,300.00");
});
