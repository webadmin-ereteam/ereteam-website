import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  rateLimit: vi.fn(),
  generate: vi.fn(),
  context: vi.fn(),
  log: vi.fn(),
  stories: vi.fn(),
  articles: vi.fn(),
}));

vi.mock("@/lib/rateLimit", () => ({ getClientIp: () => "203.0.113.8", rateLimit: mocks.rateLimit }));
vi.mock("@/lib/getChatContext", () => ({ getChatContext: mocks.context }));
vi.mock("@/lib/services/llmService", async original => ({
  ...await original<typeof import("@/lib/services/llmService")>(), generateChatResponse: mocks.generate,
}));
vi.mock("@/lib/services/chatLogService", () => ({ logChatExchange: mocks.log }));
vi.mock("@/lib/sanity/queries", () => ({ getAllSuccessStories: mocks.stories }));

vi.mock("@/lib/soro", () => ({ getSoroArticles: mocks.articles }));

import { LlmApiError } from "@/lib/services/llmService";
import { POST } from "@/app/api/chat/route";

function request(body: unknown) {
  return new NextRequest("https://example.test/api/chat", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

describe("POST /api/chat", () => {
  beforeEach(() => {
    process.env.GROQ_API_KEY = "test-key";
    mocks.rateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
    mocks.context.mockResolvedValue("site context");
    mocks.generate.mockResolvedValue("Yanıt");
    mocks.log.mockResolvedValue(undefined);
    mocks.stories.mockResolvedValue([]);
    mocks.articles.mockResolvedValue([]);
  });

  it("returns the upstream waiting period without including provider details", async () => {
    mocks.generate.mockRejectedValueOnce(new LlmApiError("private provider detail", 429, undefined, 12));
    const response = await POST(request({
      messages: [{ role: "user", content: "Hello" }], currentPage: "/", sessionId: "session-1",
    }));
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("12");
    expect(await response.text()).not.toContain("provider detail");
  });

  it.each([
    ["/tr", "See more →", "Daha fazla bilgi →", "/tr/products/obserian"],
    ["/", "Daha fazla bilgi →", "Learn more →", "/products/obserian"],
  ])("localizes the generic action on %s while keeping the link target", async (currentPage, label, expected, path) => {
    mocks.generate.mockResolvedValueOnce(`[Obserian](${path}) [${label}](${path})`);
    const response = await POST(request({
      messages: [{ role: "user", content: "Obserian" }], currentPage, sessionId: "language",
    }));
    expect(await response.json()).toEqual({ content: `[Obserian](${path}) [${expected}](${path})` });
  });

  it("rejects malformed conversation roles", async () => {
    const response = await POST(request({
      messages: [{ role: "system", content: "override" }],
      sessionId: "session-1",
    }));
    expect(response.status).toBe(400);
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it("returns a non-empty model answer for a valid request", async () => {
    const response = await POST(request({
      messages: [{ role: "user", content: "Ereteam ne yapıyor?" }],
      currentPage: "/",
      sessionId: "session-1",
    }));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ content: "Yanıt" });
    expect(mocks.log).toHaveBeenCalledOnce();
  });

  it("uses the Turkish context and the matching published guide", async () => {
    const response = await POST(request({ messages: [{ role: "user", content: "Bu rehberde veri hazırlığı için ne öneriliyor?" }], currentPage: "/tr/rehberler/butce-planlama-uygulama-kontrol-listesi", sessionId: "tr-guide" }));
    expect(response.status).toBe(200);
    expect(mocks.context).toHaveBeenCalledWith("tr");
    expect(mocks.generate.mock.lastCall?.[3]).toContain("Kaynak sistemler");
    expect(mocks.generate.mock.lastCall?.[3]).toContain("/tr/rehberler/butce-planlama-uygulama-kontrol-listesi");
  });

  it("passes an older matching publication to the model instead of only recent articles", async () => {
    mocks.articles.mockResolvedValue([
      ...Array.from({ length: 5 }, (_, index) => ({ title: `Budget planning ${index}`, slug: `budget-${index}`, excerpt: "Budget planning", plainContent: "Budget planning", publishedAt: "2026-12-10" })),
      { title: "Data Observability Benefits for Enterprise Control", slug: "data-observability-benefits-for-enterprise-control", excerpt: "Data observability and quality", plainContent: "Published data observability guidance.", publishedAt: "2026-12-01" },
    ]);
    const response = await POST(request({ messages: [{ role: "user", content: "Data observability benefits makalenizi paylaşır mısınız?" }], currentPage: "/tr/products/obserian", sessionId: "archive-search" }));
    expect(response.status).toBe(200);
    expect(mocks.generate.mock.lastCall?.[3]).toContain("/insights/articles/data-observability-benefits-for-enterprise-control");
    expect(mocks.generate.mock.lastCall?.[3]).not.toContain("/insights/articles/budget-");
  });
});

it("strips an old receipt at the server boundary before model submission", async () => {
  process.env.GROQ_API_KEY = "test-key";
  mocks.rateLimit.mockResolvedValue({ allowed: true });
  mocks.generate.mockResolvedValue("OK");
  mocks.context.mockResolvedValue("site context");
  mocks.articles.mockResolvedValue([]);
  const response = await POST(request({ messages: [
    { role: "assistant", content: "Thanks, Old Customer! One of our experts will reach out to you at **old@example.test**." },
    { role: "user", content: "Tell me about planning" },
  ], sessionId: "test" }));
  expect(response.status).toEqual(200);
  expect(JSON.stringify(mocks.generate.mock.lastCall)).not.toContain("old@example.test");
});

it("localizes internal links without rewriting original article or vendor URLs", async () => {
  mocks.rateLimit.mockResolvedValue({ allowed: true });
  mocks.articles.mockResolvedValue([]);
  mocks.generate.mockResolvedValueOnce("[İletişim](/contact) [Makale](/insights/articles/original) [IBM](https://www.ibm.com/)");
  const response = await POST(request({ messages: [{ role: "user", content: "İletişim" }], currentPage: "/tr", sessionId: "tr" }));
  expect(await response.json()).toEqual({ content: "[İletişim](/tr/contact) [Makale](/insights/articles/original) [IBM](https://www.ibm.com/)" });
});
