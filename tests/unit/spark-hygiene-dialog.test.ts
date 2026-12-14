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

const request = vi.fn();
const label = "Invoice status Paid değil";
const records = ["1", "2", "3", "4"].map((id): SparkRecord => ({
  id, name: "Fatura " + id, amount: 200, objectType: "Invoice", url: "/" + id,
  invoiceStatus: "open", issues: [label],
}));
const previous = "2026-12-14T11:00:00Z";
const next = "2026-12-14T12:01:00Z";
const response = (body: unknown, status = 200) => ({ status, ok: status < 300, json: async () => body });
const partial = () => response({
  updated: [records[0]], conflicts: [records[1]], failed: records.slice(2),
  reasons: [{ ...records[1], reason: "invoiceStatus" }, { ...records[2], reason: "unreadable" }, { ...records[3], reason: "readback" }],
});
let root: Root;
let container: HTMLDivElement;
function render(group = records, generatedAt = previous, missing = false) {
  const data: SparkData = {
    reportDate: "2026-12-14", periodStart: "2026-12-07", periodEnd: "2026-12-14", generatedAt,
    target: 5500, ytdInvoice: 0, openOrders: 0, pipeline: 0, weightedForecast: 0, yearWeightedPipeline: 0,
    activeDeals: 0, weeklyNewPipeline: 0, weeklyNewDeals: [], weeklyWon: [], weeklyLost: [], currentMonthOpenDeals: [],
    monthInvoices: [], monthOrders: [], monthlyInvoiceTrend: [], monthExpected: 0, monthInvoice: 0, monthlyPerformance: [],
    stageFunnel: [], hygiene: missing ? [] : [{ key: "invoice-status-not-paid", label, records: group }], revenueBreakdowns: [],
    newBusiness: { invoices: [], orders: [], sameYearDeals: [], sameYearInvoices: [], sameYearOrders: [] },
  };
  act(() => root.render(createElement(SparkLayout, null, createElement(Dashboard, {
    data, availableYears: [2026], liveYear: 2026, reportMode: "current",
    sourceState: { hubspot: { ok: true }, budget: { ok: true } },
  }))));
}
const dialog = () => container.querySelector<HTMLElement>('[role="dialog"]')!;
const button = (text: string) => Array.from(container.querySelectorAll("button")).find(el => el.textContent?.includes(text));
const click = async (text: string) => { await act(async () => { button(text)!.click(); }); };
const checkboxes = () => [...dialog().querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]')];
const save = async () => {
  await click(label);
  act(() => dialog().querySelector<HTMLInputElement>('label input[type="checkbox"]')!.click());
  await click("Seçilenleri Paid yap");
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal("fetch", request);
  Element.prototype.scrollIntoView = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  render();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  request.mockReset();
  vi.unstubAllGlobals();
});

it("requires a second action, allows a subset of failures and never retries conflicts or successes", async () => {
  request.mockResolvedValueOnce(partial()).mockResolvedValueOnce(response({ updated: [records[2]] }));
  await save();
  expect(dialog().textContent).toContain("Başarılı 1");
  expect(dialog().textContent).toContain("Çakışan 1");
  expect(dialog().textContent).toContain("Başarısız 2");
  expect(dialog().textContent).toContain("ödeme durumu rapordan sonra değişmiş");
  expect(dialog().textContent).toContain("Güncel kayıt okunamadı");
  expect(dialog().textContent).toContain("sonuç okunamadı");
  expect(checkboxes().map(el => el.checked)).toEqual([false, false, false]);
  await click("Başarısızları seç");
  expect(checkboxes().map(el => el.checked)).toEqual([false, true, true]);
  expect(checkboxes()[0].disabled).toBe(true);
  await click("Vazgeç");
  await click("Başarısızları seç");
  act(() => checkboxes()[2].click());
  expect(request).toHaveBeenCalledOnce();
  await click("Seçilenleri yeniden dene");
  expect(request).toHaveBeenCalledTimes(2);
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({
    reportYear: 2026, property: "hs_invoice_status", values: ["paid"],
    records: [{ objectType: "Invoice", id: "3", expectedStatus: "open" }],
  });
  expect(dialog().textContent).toContain("Başarılı 2");
  expect(dialog().textContent).toContain("Çakışan 1");
  expect(dialog().textContent).toContain("Başarısız 1");
});

it("validates the same group only when a fresh timestamp arrives and only retries unresolved rows", async () => {
  request.mockResolvedValueOnce(partial()).mockResolvedValueOnce(response({ refreshed: true, generatedAt: next }));
  await save();
  const current = dialog();
  await click("Yenile ve kalanları kontrol et");
  expect(request.mock.calls[1][0]).toBe("/api/spark/refresh");
  expect(router.refresh).toHaveBeenCalledOnce();
  expect(current.textContent).not.toContain("aynı sorun sürüyor");
  render([records[1], records[3]], next);
  expect(dialog()).toBe(current);
  expect(current.textContent).toContain("4 kaydın 2 tanesinde aynı sorun sürüyor");
  expect(current.textContent).toContain("Bu kontrolde artık görünmüyor");
  expect(checkboxes()).toHaveLength(2);
  await click("Başarısızları seç");
  expect(checkboxes().map(el => el.checked)).toEqual([false, true]);
  expect(request).toHaveBeenCalledTimes(2);
});

it("does not treat a missing hygiene group as a resolved batch", async () => {
  request.mockResolvedValueOnce(partial()).mockResolvedValueOnce(response({ refreshed: true, generatedAt: next }));
  await save();
  await click("Yenile ve kalanları kontrol et");
  render([], next, true);
  expect(dialog().textContent).toContain("Yeni raporda bu kontrol bulunamadı");
  expect(dialog().textContent).not.toContain("aynı sorun sürüyor");
  expect(button("Başarısızları seç")).toBeUndefined();
});

it("keeps the summary after every row succeeds and reports a recurrence in the next snapshot", async () => {
  request.mockResolvedValueOnce(response({ updated: records })).mockResolvedValueOnce(response({ refreshed: true, generatedAt: next }));
  await save();
  expect(checkboxes()).toHaveLength(0);
  expect(dialog().textContent).toContain("Başarılı 4");
  expect(button("Başarısızları seç")).toBeUndefined();
  await click("Yenile ve kalanları kontrol et");
  render([records[0]], next);
  expect(dialog().textContent).toContain("4 kaydın 1 tanesinde aynı sorun sürüyor");
  expect(checkboxes()).toHaveLength(1);
  expect(button("Başarısızları seç")).toBeUndefined();
});

it("does not retry a lost response automatically or display a raw network error", async () => {
  request.mockRejectedValueOnce(new Error("raw network stack"));
  await save();
  expect(dialog().textContent).toContain("Başarısız 4");
  expect(dialog().textContent).not.toContain("raw network stack");
  await click("Başarısızları seç");
  expect(request).toHaveBeenCalledOnce();
});

it("retains the applied filter through refresh without losing access to the one remaining row", async () => {
  request.mockResolvedValueOnce(partial()).mockResolvedValueOnce(response({ refreshed: true, generatedAt: next }));
  await save();
  const filter = dialog().querySelector<HTMLInputElement>('input[aria-label="Kayıtlarda ara"]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(filter, "Fatura 3");
    filter.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(checkboxes()).toHaveLength(1);
  await click("Yenile ve kalanları kontrol et");
  render([records[3]], next);
  expect(dialog().querySelector<HTMLInputElement>('input[aria-label="Kayıtlarda ara"]')!.value).toBe("Fatura 3");
  expect(checkboxes()).toHaveLength(0);
  expect(button("Başarısızları seç")).toBeUndefined();
  await click("Filtreleri temizle");
  expect(checkboxes()).toHaveLength(1);
  expect(button("Başarısızları seç")).toBeDefined();
});

it("confirms an empty group without treating unrelated checks as part of the batch", async () => {
  request.mockResolvedValueOnce(partial()).mockResolvedValueOnce(response({ refreshed: true, generatedAt: next }));
  await save();
  await click("Yenile ve kalanları kontrol et");
  render([], next);
  expect(dialog().textContent).toContain("4 kaydın hiçbiri bu kontrolde görünmüyor");
  expect(button("Başarısızları seç")).toBeUndefined();
});
