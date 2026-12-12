import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { collectSparkData } from "@/lib/spark/collector";
import type { fetchHubSpotData, HubSpotObject, StageMap } from "@/lib/spark/hubspot";

const row = (id: string, properties: Record<string, string>): HubSpotObject => ({ id, properties });
const stages: StageMap = new Map([
  ["open", { label: "Aktif", probability: .2, isClosed: false, displayOrder: 0, pipelineLabel: "Sales" }],
  ["won", { label: "Kazanıldı", probability: 1, isClosed: true, displayOrder: 1, pipelineLabel: "Sales" }],
  ["lost", { label: "Kaybedildi", probability: 0, isClosed: true, displayOrder: 2, pipelineLabel: "Sales" }],
  ["cancel", { label: "Cancelled", probability: 0, isClosed: false, displayOrder: 3, pipelineLabel: "Orders" }],
]);
const now = new Date("2026-11-12T12:00:00Z");
function fixture(): Awaited<ReturnType<typeof fetchHubSpotData>> {
  return {
    deals: [row("d1", { dealstage: "open", closedate: "2026-12-31", createdate: "2026-11-10", amount_in_home_currency: "100", hs_projected_amount_in_home_currency: "37", dealtype: "newbusiness" }), row("won", { dealstage: "won", closedate: "2026-11-10", amount_in_home_currency: "999", dealtype: "newbusiness" }), row("carry", { dealstage: "won", closedate: "2025-11-10", dealtype: "newbusiness" }), row("lost", { dealstage: "lost", closedate: "2026-11-10", amount_in_home_currency: "999", dealtype: "newbusiness" }), row("missing", { dealstage: "open", amount_in_home_currency: "999" }), row("next", { dealstage: "open", closedate: "2026-12-31T21:00:00Z", amount_in_home_currency: "500", hs_projected_amount_in_home_currency: "50" })],
    invoices: [row("i1", { hs_invoice_date: "2026-11-01", hs_amount_billed_in_company_currency: "100", status: "Invoiced", hs_invoice_status: "paid", revenue_type: "License;Project" }), row("i2", { hs_invoice_date: "2026-11-02", hs_amount_billed_in_company_currency: "-10", hs_invoice_status: "open" }), row("cancelled", { hs_invoice_date: "2026-11-01", hs_amount_billed_in_company_currency: "999", status: "Cancelled" }), row("next-invoice", { hs_invoice_date: "2026-12-31T21:00:00Z", hs_amount_billed_in_company_currency: "500" })],
    orders: [row("o1", { hs_pipeline_stage: "open", hs_processed_date: "2026-12-01", hs_homecurrency_amount: "50" }), row("closed", { hs_pipeline_stage: "won", hs_processed_date: "2026-11-01", hs_homecurrency_amount: "999" }), row("cancelled", { hs_pipeline_stage: "cancel", hs_processed_date: "2026-11-01", hs_homecurrency_amount: "999" })],
    dealStages: stages, orderStages: stages, ownerMap: new Map(), invoiceDeals: new Map([["i1", ["won"]], ["i2", ["carry"]], ["cancelled", []], ["next-invoice", []]]), orderDeals: new Map([["o1", ["won"]], ["closed", []], ["cancelled", []]]), invoiceCancelledValue: "Cancelled",
  };
}
beforeEach(() => { vi.stubEnv("SPARK_LICENSE_TARGET_2026", "100"); vi.stubEnv("SPARK_SERVICE_TARGET_2026", "100"); });
afterEach(() => vi.unstubAllEnvs());

it("reconciles headline, monthly, funnel and single-valued breakdown populations", async () => {
  const { data } = await collectSparkData(now, { hubspot: fixture() });
  expect([data.ytdInvoice, data.openOrders, data.pipeline, data.yearWeightedPipeline, data.activeDeals, data.target]).toEqual([90, 50, 100, 37, 1, 200]);
  expect(data.monthlyPerformance.flatMap(m => m.invoices).map(r => r.id).sort()).toEqual(["i1", "i2"]);
  expect(data.monthlyPerformance.flatMap(m => m.orders).map(r => r.id)).toEqual(["o1"]);
  expect(data.stageFunnel.flatMap(s => s.records).map(r => r.id)).toEqual(["d1"]);
  expect(data.revenueBreakdowns.find(b => b.key === "country")?.entries[0].label).toBe("Belirtilmemiş");
  expect(data.revenueBreakdowns.find(b => b.key === "revenueType")?.entries.find(e => e.key === "License")?.invoices.map(r => r.id)).toEqual(["i1"]);
  expect(data.revenueBreakdowns.find(b => b.key === "revenueType")?.entries.find(e => e.key === "Project")?.invoices.map(r => r.id)).toEqual(["i1"]);
});

it("keeps Paid hygiene separate from financial inclusion and retains carry-over New Business", async () => {
  const { data } = await collectSparkData(now, { hubspot: fixture() });
  expect(data.hygiene.find(g => g.key === "invoice-status-not-paid")?.records.map(r => r.id)).toEqual(["i2"]);
  expect(data.newBusiness.invoices.map(r => [r.id, r.carryover])).toEqual([["i1", false], ["i2", true]]);
  expect(data.newBusiness.sameYearInvoices.map(r => r.id)).toEqual(["i1"]);
  expect(data.weeklyNewDeals.map(r => r.id)).toEqual(["d1"]);
  expect(data.weeklyWon.map(r => r.id)).toEqual(["won"]);
  expect(data.weeklyLost.map(r => r.id)).toEqual(["lost"]);
  expect(data.hygiene.find(g => g.key === "noCloseDate")?.records.map(r => r.id)).toEqual(["missing"]);
});

it("excludes negative adjustment amounts from missing-amount issues while retaining their value", async () => {
  const hubspot = fixture();
  hubspot.deals.push(row("negative", { dealstage: "open", closedate: "2026-11-11", amount_in_home_currency: "-5", hs_projected_amount_in_home_currency: "-2" }));
  const { data } = await collectSparkData(now, { hubspot });
  expect(data.pipeline).toBe(95);
  expect(data.hygiene.find(g => g.key === "noAmount")?.records).toEqual([]);
});

it("fails loudly on a malformed financial source", async () => {
  const hubspot = fixture(); hubspot.invoices[0].properties.hs_amount_billed_in_company_currency = "1,000";
  await expect(collectSparkData(now, { hubspot })).rejects.toThrow(/geçerli bir tutar/);
});

it("scopes next-year planning to Istanbul boundaries and surfaces missing targets", async () => {
  vi.stubEnv("SPARK_LICENSE_TARGET_2027", ""); vi.stubEnv("SPARK_SERVICE_TARGET_2027", "");
  const { data, sourceState } = await collectSparkData(now, { reportYear: 2027, hubspot: fixture() });
  expect([data.ytdInvoice, data.pipeline, data.yearWeightedPipeline, data.activeDeals]).toEqual([500, 500, 50, 1]);
  expect(sourceState.hubspot.ok).toBe(true); expect(sourceState.budget.ok).toBe(false); expect(data.target).toBe(0);
});

it("counts newly opened deals across close years without changing annual pipeline populations", async () => {
  const hubspot = fixture();
  hubspot.deals = [
    row("pa", { dealstage: "open", dealtype: "newbusiness", createdate: "2026-12-01T12:16:37.535Z", closedate: "2026-12-31T12:16:06.471Z", amount_in_home_currency: "50000", hs_projected_amount_in_home_currency: "5000" }),
    row("service", { dealstage: "open", dealtype: "newbusiness", createdate: "2026-11-30T14:00:23.054Z", closedate: "2026-12-11T11:04:16.498Z", amount_in_home_currency: "6750", hs_projected_amount_in_home_currency: "4725" }),
    row("next-year", { dealstage: "open", dealtype: "newbusiness", createdate: "2026-11-30T13:22:34.109Z", closedate: "2027-02-28T14:06:46.201Z", amount_in_home_currency: "20000", hs_projected_amount_in_home_currency: "2000" }),
  ];
  const generatedAt = new Date("2026-12-01T13:00:00Z");
  const { data } = await collectSparkData(generatedAt, { hubspot });
  expect(data.weeklyMovementScope).toBe("all-close-years");
  expect(data.weeklyNewDeals.map(r => r.id)).toEqual(["pa", "service", "next-year"]);
  expect(data.weeklyNewPipeline).toBe(76750);
  expect(data.weeklyNewPipeline).toBe(data.weeklyNewDeals.reduce((total, r) => total + r.amount, 0));
  expect([data.pipeline, data.yearWeightedPipeline, data.activeDeals]).toEqual([56750, 9725, 2]);
  expect(data.monthlyPerformance.flatMap(m => m.deals).map(r => r.id)).toEqual(["pa", "service"]);
  expect(data.stageFunnel.flatMap(s => s.records).map(r => r.id)).toEqual(["pa", "service"]);
  expect(data.revenueBreakdowns.find(b => b.key === "country")?.entries.flatMap(e => e.deals).map(r => r.id)).toEqual(["pa", "service"]);

  const { data: planning } = await collectSparkData(generatedAt, { reportYear: 2027, hubspot });
  expect(planning.weeklyMovementScope).toBe("report-year");
  expect(planning.weeklyNewDeals.map(r => r.id)).toEqual(["next-year"]);
  expect([planning.weeklyNewPipeline, planning.pipeline, planning.activeDeals]).toEqual([20000, 20000, 1]);
});

it("uses the full Istanbul creation window and keeps only currently open New Business", async () => {
  const hubspot = fixture();
  const properties = { dealstage: "open", dealtype: "newbusiness", amount_in_home_currency: "10" };
  hubspot.deals = [
    row("before-window", { ...properties, createdate: "2026-11-23T20:59:59.999Z" }),
    row("window-start", { ...properties, createdate: "2026-11-23T21:00:00Z" }),
    row("cutoff", { ...properties, createdate: "2026-12-01T13:00:00Z", closedate: "2025-12-31" }),
    row("after-cutoff", { ...properties, createdate: "2026-12-01T13:00:00.001Z" }),
    row("existing", { ...properties, createdate: "2026-11-30", dealtype: "existingbusiness" }),
    row("unclassified", { ...properties, createdate: "2026-11-30", dealtype: "" }),
    row("won", { ...properties, createdate: "2026-11-30", dealstage: "won" }),
    row("lost", { ...properties, createdate: "2026-11-30", dealstage: "lost" }),
    row("closed-flag", { ...properties, createdate: "2026-11-30", hs_is_closed: "true" }),
  ];
  const { data } = await collectSparkData(new Date("2026-12-01T13:00:00Z"), { hubspot });
  expect(data.weeklyNewDeals.map(r => r.id)).toEqual(["window-start", "cutoff"]);
  expect(data.weeklyNewDeals.map(r => r.date)).toEqual(["2026-11-23T21:00:00Z", "2026-12-01T13:00:00Z"]);
  expect(data.weeklyNewPipeline).toBe(20);
  expect(data.pipeline).toBe(0);
  expect(data.hygiene.find(g => g.key === "noCloseDate")?.records.map(r => r.id)).toContain("window-start");
});

it("retains December events in the live rolling window after the Istanbul year boundary", async () => {
  const hubspot = fixture();
  const properties = { dealtype: "newbusiness", amount_in_home_currency: "10" };
  hubspot.deals = [
    row("december-created", { ...properties, dealstage: "open", createdate: "2026-12-31T20:59:59Z", closedate: "2028-01-01" }),
    row("december-won", { ...properties, dealstage: "won", closedate: "2026-12-31T20:59:59Z" }),
    row("december-lost", { ...properties, dealstage: "lost", closedate: "2026-12-31T20:59:59Z" }),
    row("january-won", { ...properties, dealstage: "won", closedate: "2026-12-31T21:00:00Z" }),
    row("older-won", { ...properties, dealstage: "won", closedate: "2026-12-24T20:59:59Z" }),
    row("future-lost", { ...properties, dealstage: "lost", closedate: "2027-01-01T00:00:00.001Z" }),
  ];
  const generatedAt = new Date("2027-01-01T00:00:00Z");
  const { data } = await collectSparkData(generatedAt, { hubspot });
  expect(data.weeklyNewDeals.map(r => r.id)).toEqual(["december-created"]);
  expect(data.weeklyWon.map(r => r.id)).toEqual(["december-won", "january-won"]);
  expect(data.weeklyLost.map(r => r.id)).toEqual(["december-lost"]);
  expect(data.pipeline).toBe(0);

  const { data: planning } = await collectSparkData(generatedAt, { reportYear: 2028, hubspot });
  expect(planning.weeklyNewDeals.map(r => r.id)).toEqual(["december-created"]);
  expect(planning.weeklyWon).toEqual([]);
  expect(planning.weeklyLost).toEqual([]);
});

it("supplies cross-year open scenario candidates without widening the canonical pipeline", async () => {
  const { data } = await collectSparkData(now, { hubspot: fixture() });
  expect(data.scenarioDeals?.map((deal) => deal.id)).toEqual(["d1", "missing", "next"]);
  expect(data.pipeline).toBe(100);
  expect(data.stageFunnel.flatMap((stage) => stage.records).map((deal) => deal.id)).toEqual(["d1"]);
});

it("deducts all-year included invoices and open orders from scenario balances", async () => {
  const hubspot = fixture();
  hubspot.invoiceDeals = new Map([["i1", ["d1", "d1"]], ["i2", ["d1"]], ["next-invoice", ["d1"]], ["cancelled", ["d1"]]]);
  hubspot.orderDeals = new Map([["o1", ["d1"]], ["closed", ["d1"]], ["cancelled", ["d1"]]]);
  const { data } = await collectSparkData(now, { hubspot });
  expect(data.scenarioDeals?.find((deal) => deal.id === "d1")).toMatchObject({ committedAmount: 640, sharedCommitment: false });
  expect([data.ytdInvoice, data.openOrders, data.pipeline]).toEqual([90, 50, 100]);
});

it("marks financial records associated with multiple deals as ambiguous for scenarios", async () => {
  const hubspot = fixture();
  hubspot.invoiceDeals.set("i1", ["d1", "next"]);
  const { data } = await collectSparkData(now, { hubspot });
  expect(data.scenarioDeals?.filter((deal) => deal.sharedCommitment).map((deal) => deal.id)).toEqual(["d1", "next"]);
});

it("rebuilds historical years after midnight using the same read and late CRM corrections", async () => {
  const { collectSparkReports } = await import("@/lib/spark/collector");
  const hubspot = fixture();
  const invoice = hubspot.invoices[0];
  invoice.properties.hs_invoice_date = "2026-12-31T20:55:00Z";
  const first = await collectSparkReports(new Date("2026-12-31T21:10:00Z"), [], hubspot);
  const past = first.history.find(item => item.data.reportDate === "2026-12-31")!.data;
  expect(past.generatedAt).toBe("2026-12-31T21:10:00.000Z");
  expect(past.periodEnd).toBe("2026-12-31T20:59:59.999Z");
  expect([past.ytdInvoice, past.monthInvoice, past.pipeline, past.monthExpected, past.target])
    .toEqual([90, 100, 100, 50, 200]);
  expect(first.current.data.ytdInvoice).toBe(500);
  expect(first.planning.data.reportDate).toBe("2028-01-01");
  expect(past.scenarioDeals).toBeUndefined();
  expect(past.hygiene.some(h => h.key === "noCloseDate")).toBe(false);

  invoice.properties.hs_amount_billed_in_company_currency = "225";
  const adjusted = await collectSparkReports(new Date("2027-02-02T06:00:00Z"), [], hubspot);
  expect(adjusted.history.find(s => s.data.reportDate === "2026-12-31")?.data.ytdInvoice).toBe(215);

  // Moving the last invoice out of a year keeps it selectable with zero remaining.
  hubspot.invoices = [invoice];
  hubspot.deals = [];
  hubspot.orders = [];
  invoice.properties.hs_invoice_date = "2027-01-01";
  const moved = await collectSparkReports(new Date("2027-02-02T11:00:00Z"), [2026], hubspot);
  expect(moved.history[0].data.ytdInvoice).toBe(0);
  expect(moved.current.data.ytdInvoice).toBe(225);
});

it("blocks partial association maps before computing unlinked invoices and scenario commitments", async () => {
  const hubspot = fixture();
  hubspot.invoiceDeals.delete("i1");
  await expect(collectSparkData(now, { hubspot })).rejects.toThrow(/ilişki yanıtı eksik/);
  hubspot.invoiceDeals.set("i1", []);
  const { data } = await collectSparkData(now, { hubspot });
  expect(data.hygiene.find(g => g.key === "invoice-without-deal")?.records.map(r => r.id)).toEqual(["i1"]);
  hubspot.orderDeals.delete("o1");
  await expect(collectSparkData(now, { hubspot })).rejects.toThrow(/ilişki yanıtı eksik/);
});
