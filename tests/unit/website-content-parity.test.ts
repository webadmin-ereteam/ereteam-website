import { describe, expect, it } from "vitest";
import { guideRoutePairs, localizedPath } from "../../lib/website/locales";
import { planningPages } from "../../lib/website/planning";
import { planningChatContext, storyChatContext } from "../../lib/website/chat-resources";

describe("published planning content in both languages", () => {
  it("pairs all six complete guides and preserves queries and anchors", () => {
    const pairs = guideRoutePairs.filter(([path]) => path !== "/insights/guides");
    expect(pairs).toHaveLength(6);
    for (const [en, tr] of pairs) {
      const english = planningPages.find((page) => page.path === en)!;
      const turkish = planningPages.find((page) => page.path === tr)!;
      expect(english.sections).toHaveLength(turkish.sections.length);
      expect(english.sections.every((section) => section.paragraphs.every((paragraph) => paragraph.length > 100))).toBe(true);
      expect(localizedPath(tr + "?ref=guide#scope", "en")).toBe(en + "?ref=guide#scope");
      expect(localizedPath(en, "tr")).toBe(tr);
    }
  });
  it("has five implementation sections and three answered FAQs per finance area per language", () => {
    const services = planningPages.filter((page) => page.kind === "service");
    expect(services).toHaveLength(4);
    for (const page of services) {
      expect(page.sections).toHaveLength(5);
      expect(page.faqs).toHaveLength(3);
      expect(page.faqs.every((faq) => faq.question.length > 10 && faq.answer.length > 80)).toBe(true);
    }
  });
});

describe("bounded public assistant source retrieval", () => {
  it("retrieves the current guide rather than an unrelated planning FAQ", () => {
    const context = planningChatContext("Nasıl başlamalıyım?", "/tr/rehberler/personel-butcesi", "tr");
    expect(context).toContain("Personel Bütçesi");
    expect(context).toContain("Brüt ücret");
    expect(context.length).toBeLessThan(1_800);
  });
  it("retrieves the exact case and its reviewed language, retaining its URL", () => {
    const context = storyChatContext("Bu proje ne sağladı?", "/tr/use-cases/claims-analytics", "tr", [{ _id: "case", project: "Hasar Analitiği", slug: "claims-analytics", industry: "Insurance", technologies: [], summary: "Hayat dışı sigorta şirketi için hasar analitiği.", results: "Raporlama süresi kısaldı." }]);
    expect(context).toContain("Hayat dışı sigorta");
    expect(context).toContain("/tr/use-cases/claims-analytics");
  });
});
