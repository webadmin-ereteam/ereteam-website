import type { SanitySuccessStory } from "@/lib/sanity/queries";
import type { SiteLocale } from "./locales";
import type { SolutionArea } from "./case-solution-areas";

// Only promote a reviewed sentence while it is still in the published story.
// A changed or missing outcome falls back to ordinary CMS copy, never an old KPI.
export const highlights = {
  home: {
    slug: "integrated-budget-planning-forecasting-platform",
    en: ["Budget preparation time", "Reduced budget cycle from 6 weeks to 10 days."],
    tr: ["Bütçe hazırlama süresi", "Bütçe hazırlama süresi 6 haftadan 10 güne indirildi."],
  },
  finance: {
    slug: "enterprise-financial-planning-consolidation",
    en: ["Group consolidation time", "Group consolidation cycle reduced from 15 days to 4 days."],
    tr: ["Grup konsolidasyon süresi", "Grup konsolidasyon süresi 15 günden 4 güne indirildi."],
  },
  marketing: {
    slug: "trade-promotion-analytics-roi-measurement",
    en: ["Time to evaluate a promotion", "Promotion evaluation time reduced from 3 weeks to 2 days."],
    tr: ["Promosyon değerlendirme süresi", "Promosyon değerlendirme süresi 3 haftadan 2 güne indirildi."],
  },
  "data-ai": {
    slug: "credit-risk-analytics-ifrs-9-reporting",
    en: ["IFRS 9 reporting time", "IFRS 9 reporting cycle reduced from 3 weeks to 4 days."],
    tr: ["IFRS 9 raporlarının hazırlanma süresi", "IFRS 9 raporlarının hazırlanma süresi 3 haftadan 4 güne indirildi."],
  },
} as const satisfies Record<SolutionArea | "home", {slug: string} & Record<SiteLocale, readonly [string, string]>>;

export function storyHighlight(story: Pick<SanitySuccessStory, "slug" | "results">, locale: SiteLocale) {
  const item = Object.values(highlights).find(entry => entry.slug === story.slug);
  if (!item || !story.results) return;
  const [label, sentence] = item[locale];
  const sentences = story.results.trim().split(/(?<=\.)\s+/);
  if (!sentences.includes(sentence)) return;
  // Match durations only. The 9 in "IFRS 9" is part of the standard's name.
  const change = /(\d+) (weeks to|days to|haftadan|günden) (\d+) (?:days|güne)/.exec(sentence);
  if (!change) return;
  const [, before, interval, after] = change;
  const weeks = interval === "weeks to" || interval === "haftadan";
  const days = locale === "tr" ? "gün" : "days";
  return {
    label, sentence, before, after,
    unit: weeks ? (locale === "tr" ? "hafta" : "weeks") : days,
    days, remaining: sentences.filter(s => s !== sentence).join(" "),
  };
}
