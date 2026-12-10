import { describe, expect, it } from "vitest";
import mapping from "@/content/website/case-solution-areas.json";
import { caseSolutionArea } from "@/lib/website/case-solution-areas";

describe("reviewed case-study solution areas", () => {
  it("retains all 33 reviewed assignments and the approved distribution", () => {
    const areas = Object.values(mapping);
    expect(areas).toHaveLength(33);
    expect(areas.filter((area) => area === "data-ai")).toHaveLength(20);
    expect(areas.filter((area) => area === "finance")).toHaveLength(7);
    expect(areas.filter((area) => area === "marketing")).toHaveLength(6);
  });
  it("applies user corrections with stable English keys for both languages", () => {
    expect(caseSolutionArea({ project: "Ticari Analitik ve Pazar Analizi Platformu", projectKey: "Commercial Analytics & Market Intelligence Platform" })).toBe("data-ai");
    expect(caseSolutionArea({ project: "Entegre Ticari Raporlama Platformu", slug: "integrated-commercial-reporting-platform" })).toBe("finance");
    expect(caseSolutionArea({ project: "Future project" })).toBeUndefined();
    expect(caseSolutionArea({ project: "Future project", slug: "constructor" })).toBeUndefined();
  });
});
