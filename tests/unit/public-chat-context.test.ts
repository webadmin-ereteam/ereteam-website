import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ unstable_cache: (build: unknown) => build }));
vi.mock("@/lib/sanity/queries", () => ({
  getAllSuccessStories: async () => [], getAllActiveJobPostings: async () => [],
  getAllPartners: async () => [], getPartnersBoard: async () => [],
}));
vi.mock("@/lib/linkedin", () => ({ getLinkedInPosts: async () => [], LINKEDIN_CACHE_TAG: "linkedin" }));
vi.mock("@/lib/soro", () => ({ getSoroArticles: async () => [], SORO_CACHE_TAG: "soro", SORO_REVALIDATE_SECONDS: 60 }));

import { buildChatContext } from "@/lib/getChatContext";

describe("public assistant product and service coverage", () => {
  it("retains both planning and data observability in English", async () => {
    const context = await buildChatContext("en");
    expect(context).toContain("IBM Planning Analytics");
    expect(context).toContain("consulting in Turkey and the United States");
    expect(context).toContain("AI-powered data observability, quality and governance");
    expect(context).toContain("/products/obserian");
    expect(context).toContain("/services/financial-performance-intelligence");
  });
  it("uses reviewed Turkish product descriptions and matching local URLs", async () => {
    const context = await buildChatContext("tr");
    expect(context).toContain("yapay zekâ destekli veri gözlemlenebilirliği");
    expect(context).toContain("Finansal Performans");
    expect(context).toContain("Türkiye’de ve ABD’de kurumsal bütçe planlama");
    expect(context).toContain("/tr/products/obserian");
    expect(context).toContain("/tr/rehberler");
    expect(context).not.toContain("AI-yüklü");
    expect(context).toContain("[Daha fazla bilgi →]");
    expect(context).toContain("veri soy ağacı");
  });
});
