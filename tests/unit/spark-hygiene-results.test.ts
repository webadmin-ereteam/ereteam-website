import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { PATCH } from "@/app/api/spark/hygiene/route";
import { resultRows } from "@/lib/spark/hygieneResults";

const mocks = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("@/lib/presales/session", () => ({ verifySessionToken: async () => true }));
vi.mock("@/lib/rateLimit", () => ({ getClientIp: () => "test", rateLimit: async () => ({ allowed: true }) }));
vi.mock("@/lib/spark/hubspot", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/spark/hubspot")>(),
  fetchHubSpotPropertyCatalog: async () => [
    { name: "status", options: [{ value: "invoiced" }, { value: "cancelled" }] },
    { name: "hs_invoice_status", options: [{ value: "paid" }, { value: "open" }] },
  ],
  fetchHubSpotObjectsByIds: mocks.read,
  updateHubSpotObjectPropertiesBatch: mocks.write,
}));

const request = (ids: string[]) => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-14T12:00:00Z"));
  return new NextRequest("https://example.test/api/spark/hygiene", {
    method: "PATCH", headers: { cookie: "spark_session=test", "Content-Type": "application/json" },
    body: JSON.stringify({
      reportYear: 2026, property: "hs_invoice_status", values: ["paid"],
      records: ids.map(id => ({ objectType: "Invoice", id, expectedStatus: "open" })),
    }),
  });
};
const invoice = (id: string, payment = "open", status = "invoiced", date = "2026-12-01") => ({
  id, properties: { hs_invoice_status: payment, hs_invoice_date: date, status },
});
afterEach(() => { vi.useRealTimers(); vi.resetAllMocks(); });

it("gives one explanation per record even when HubSpot only confirms part of a batch", async () => {
  mocks.read.mockResolvedValueOnce([
    invoice("1"), invoice("2", "paid"), invoice("3", "draft"), invoice("4", "open", "cancelled"),
    invoice("5", "open", "invoiced", "2027-01-01"), invoice("6"), invoice("7"),
  ]).mockResolvedValueOnce([invoice("1", "paid"), invoice("6")]);
  mocks.write.mockRejectedValueOnce(new Error("internal HubSpot diagnostic"));
  const response = await PATCH(request(["1", "2", "3", "4", "5", "6", "7", "8"]));
  const body = await response.json();
  expect(body.ok).toBe(false);
  expect(body.reasons).toHaveLength(8);
  expect(JSON.stringify(body)).not.toContain("internal HubSpot diagnostic");
  expect(Object.fromEntries(body.reasons.map((r: { id: string; reason: string }) => [r.id, r.reason]))).toEqual({
    1: "verified", 2: "alreadyPaid", 3: "invoiceStatus", 4: "excludedInvoice",
    5: "year", 6: "write", 7: "readback", 8: "missing",
  });
  expect(mocks.write).toHaveBeenCalledOnce();
  expect(mocks.write.mock.calls[0][1].map((r: { id: string }) => r.id)).toEqual(["1", "6", "7"]);
});

it("separates an unreadable record before a write from an inconclusive readback", async () => {
  mocks.read.mockRejectedValueOnce(new Error("not reachable"));
  const blocked = await PATCH(request(["1"]));
  expect((await blocked.json()).reasons[0].reason).toBe("unreadable");
  expect(mocks.write).not.toHaveBeenCalled();
  mocks.read.mockResolvedValueOnce([invoice("1")]).mockRejectedValueOnce(new Error("unknown"));
  mocks.write.mockResolvedValueOnce([]);
  const unverifiable = await PATCH(request(["1"]));
  expect((await unverifiable.json()).reasons[0].reason).toBe("readback");
  expect(mocks.write).toHaveBeenCalledOnce();
});

it("matches the reason by both object type and ID and fails closed for missing results", () => {
  const rows = (["Invoice", "Deal", "Order"] as const).map(objectType => ({
    objectType, id: "1", name: "Same", amount: 0, url: "/" + objectType,
  }));
  const result = resultRows(rows, {
    updated: [rows[0]], conflicts: [rows[1]], reasons: [{ ...rows[1], reason: "inactiveDeal" }],
  });
  expect(result.rows.map(item => item.status)).toEqual(["updated", "conflicts", "failed"]);
  expect(result.rows[1].reason).toContain("Fırsat");
  expect(result.rows[2].reason).not.toContain("Fırsat");
});
