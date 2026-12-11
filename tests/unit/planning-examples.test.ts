import { describe, expect, it } from "vitest";
import { planningExample, planningExampleContext } from "@/lib/website/planning-examples";
import { planningChatContext } from "@/lib/website/chat-resources";
import { planningPages } from "@/lib/website/planning";

const number = (value: string) => Number(value.replace(/\D/g, ""));

describe("illustrative planning guidance", () => {
  it("keeps scenario revenue, variable cost and contribution arithmetically consistent in both languages", () => {
    for (const locale of ["en", "tr"] as const) {
      const rows = planningExample("/insights/guides/scenario-planning", locale)!.rows;
      for (const column of [1, 2]) {
        const quantity = number(rows[0][column]);
        expect(number(rows[3][column])).toBe(quantity * number(rows[1][column]));
        expect(number(rows[4][column])).toBe(quantity * number(rows[2][column]));
        expect(number(rows[5][column])).toBe(number(rows[3][column]) - number(rows[4][column]));
      }
    }
  });
  it("compares spreadsheet revenue in the same units rather than reporting a false variance", () => {
    for (const locale of ["en", "tr"] as const) {
      const rows = planningExample("/insights/guides/moving-from-excel-to-budget-planning", locale)!.rows;
      expect(number(rows[0][1]) * number(rows[1][1])).toBe(number(rows[4][1]));
      expect(number(rows[3][2]) * 1_000).toBe(number(rows[4][2]));
      expect(number(rows[4][1])).toBe(number(rows[4][2]));
    }
  });
  it("retrieves the local example with its illustrative label within the existing guide budget", () => {
    expect(planningExample("/tr/rehberler/senaryo-planlama", "tr")).toEqual(planningExample("/insights/guides/scenario-planning", "tr"));
    expect(planningExample("/insights/guides/workforce-budgeting", "en")).toBeUndefined();
    expect(planningExample("constructor", "en")).toBeUndefined();
    const text = planningChatContext("Senaryo örneğindeki katkı payı nasıl hesaplanıyor?", "/tr/rehberler/senaryo-planlama", "tr");
    expect(text).toContain("ILLUSTRATIVE EXAMPLE, NOT A CUSTOMER RESULT");
    expect(text).toContain("31.500 TL");
    expect(text.length).toBeLessThan(1_850);
    expect(planningExampleContext("/insights/guides/scenario-planning", "en")).toContain("Contribution is not net profit");
  });
  it("retains original publication dates for genuinely revised guides", () => {
    const revised = planningPages.filter((page) => page.updated === "2026-12-11");
    expect(revised).toHaveLength(6);
    for (const page of revised) expect("published" in page && page.published).toBe("2026-12-10");
  });
});
