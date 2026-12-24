import { beforeEach, expect, it, vi } from "vitest";
import { Response } from "undici";
import { readLogo } from "@/lib/presales/logo";
import { ssrfSafeFetch } from "@/lib/presales/ssrfGuard";

const m = vi.hoisted(() => ({ lookup: vi.fn(), fetch: vi.fn(), agent: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup: m.lookup }));
vi.mock("undici", async importOriginal => ({
  ...await importOriginal<typeof import("undici")>(),
  fetch: m.fetch,
  Agent: class {
    constructor(options: unknown) { m.agent(options); }
    async close() {}
  },
}));

const image = new URL("https://example.test/logo");
const request = () => ssrfSafeFetch(image, { signal: AbortSignal.timeout(1000) });
const publicAddress = { address: "93.184.216.34", family: 4 };
const headers = { "content-type": "image/png" };
beforeEach(() => {
  m.lookup.mockReset().mockResolvedValue([publicAddress]);
  m.fetch.mockReset();
});

it("pins the socket to the reviewed address without changing the requested host", async () => {
  m.fetch.mockResolvedValueOnce(new Response(null));
  await request();
  expect(m.fetch).toHaveBeenCalledWith(image, expect.objectContaining({ redirect: "manual" }));
  const callback = vi.fn();
  m.agent.mock.calls[0][0].connect.lookup(image.hostname, { all: true }, callback);
  expect(callback).toHaveBeenCalledWith(null, [publicAddress]);
  expect(m.lookup).toHaveBeenCalledTimes(1);
});

it("rechecks redirected addresses and refuses mixed DNS answers", async () => {
  m.fetch.mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "https://other.test/" } }));
  m.lookup.mockResolvedValueOnce([publicAddress]).mockResolvedValueOnce([publicAddress, { address: "10.1.1.1" }]);
  await expect(request()).rejects.toThrow("erişilemiyor");
  expect(m.fetch).toHaveBeenCalledTimes(1);
});

it.each(["127.0.0.1", "169.254.169.254", "::1", "::ffff:7f00:1", "fe80::1", "ff02::1"])("blocks %s before fetching", async address => {
  m.lookup.mockResolvedValueOnce([{ address }]);
  await expect(request()).rejects.toThrow("erişilemiyor");
  expect(m.fetch).not.toHaveBeenCalled();
});

it("checks bytes even without Content-Length and validates image signatures", async () => {
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  await expect(readLogo(new Response(png, { headers }), 8)).resolves.toMatchObject({ mimeType: "image/png" });
  await expect(readLogo(new Response(png, { headers }), 7)).rejects.toThrow("çok büyük");
  await expect(readLogo(new Response("html", { headers }), 8)).rejects.toThrow("görseline");
});
