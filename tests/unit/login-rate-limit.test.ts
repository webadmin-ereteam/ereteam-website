import { beforeEach, describe, expect, it, vi } from "vitest";
import { verifyDatabaseLogin } from "@/lib/server/loginLimit";

const m = vi.hoisted(() => ({ reserve: vi.fn(), clear: vi.fn(), verify: vi.fn() }));
vi.mock("@/lib/rateLimit", () => ({ consumeRateLimitBucket: m.reserve }));
vi.mock("@/lib/server/db", () => ({ prisma: { rateLimitBucket: { deleteMany: m.clear } } }));

describe("database login limits", () => {
  beforeEach(() => {
    m.reserve.mockResolvedValue({ allowed: true });
    m.verify.mockResolvedValue(42);
    m.clear.mockResolvedValue({ count: 1 });
  });

  it("reserves before checking each password and retains failed attempts", async () => {
    m.verify.mockResolvedValueOnce(null);
    expect(await verifyDatabaseLogin("presales", m.verify)).toEqual({ status: "invalid" });
    expect(m.reserve).toHaveBeenCalledWith(expect.anything(), "login-failures:presales", 6, 600_000);
    expect(m.reserve).toHaveBeenCalledBefore(m.verify);
    expect(m.clear).not.toHaveBeenCalled();
  });

  it("blocks the seventh attempt without testing credentials", async () => {
    m.reserve.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 61 });
    expect(await verifyDatabaseLogin("presales", m.verify)).toEqual({ status: "locked", retryAfterMinutes: 2 });
    expect(m.verify).not.toHaveBeenCalled();
  });

  it.each(["presales", "spark"] as const)("clears only the current %s bucket on success", async audience => {
    m.verify.mockResolvedValueOnce(0);
    expect(await verifyDatabaseLogin(audience, m.verify)).toEqual({ status: "authorized", value: 0 });
    expect(m.clear).toHaveBeenCalledWith({ where: { key: "login-failures:" + audience, windowStart: expect.any(Date) } });
  });

  it("refuses new logins if the counter is unavailable", async () => {
    m.reserve.mockResolvedValueOnce({ allowed: false, unavailable: true });
    expect(await verifyDatabaseLogin("presales", m.verify)).toEqual({ status: "unavailable" });
    expect(m.verify).not.toHaveBeenCalled();
  });

  it("does not authorize a login when the reset fails", async () => {
    m.clear.mockRejectedValueOnce(new Error("offline"));
    expect(await verifyDatabaseLogin("presales", m.verify)).toEqual({ status: "unavailable" });
  });
});
