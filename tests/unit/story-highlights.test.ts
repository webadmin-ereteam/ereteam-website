import { describe, expect, it } from "vitest";
import { highlights, storyHighlight } from "@/lib/website/story-highlights";
import { caseSolutionArea } from "@/lib/website/case-solution-areas";

describe("reviewed case results", () => {
  for (const [area, from, to, unit] of [
    ["home", "6", "10", "weeks"],
    ["data-ai", "3", "4", "weeks"],
    ["finance", "15", "4", "days"],
    ["marketing", "3", "2", "weeks"],
  ] as const) {
    for (const locale of ["en", "tr"] as const) {
      it(`shows only the reviewed duration for ${area} in ${locale}`, () => {
        const entry = highlights[area];
        const sentence = entry[locale][1];
        const story = { slug: entry.slug, project: "", results: "A. " + sentence + " B." };
        expect(caseSolutionArea(story)).toBe(area === "home" ? "finance" : area);
        expect(storyHighlight(story, locale)).toMatchObject({
          before: from, after: to, remaining: "A. B.",
          unit: locale === "en" ? unit : unit === "weeks" ? "hafta" : "gün",
          days: locale === "en" ? "days" : "gün",
        });
        expect(storyHighlight({ ...story, results: sentence.replace(from, "99") }, locale)).toBeUndefined();
        expect(storyHighlight({ ...story, slug: "unrelated" }, locale)).toBeUndefined();
        expect(storyHighlight({ ...story, results: undefined }, locale)).toBeUndefined();
        expect(storyHighlight(story, locale === "tr" ? "en" : "tr")).toBeUndefined();
      });
    }
  }
});
