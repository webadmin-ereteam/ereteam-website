import { planningPages } from "./planning";
import buyerGuides from "@/content/website/buyer-guides.json";
import { planningExampleContext } from "./planning-examples";
import { localizedPath, type SiteLocale } from "./locales";
import type { SanitySuccessStory } from "../sanity/queries";

const normalise = (value: string) => value.toLocaleLowerCase("tr-TR").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
const stopWords = new Set(["what", "which", "does", "about", "your", "with", "have", "that", "this", "nasil", "hangi", "icin", "olan", "bir", "var", "bana", "bilgi", "verir", "misiniz", "ereteam"]);
function relevance(question: string, text: string) {
  const words = new Set(normalise(question).match(/[a-z0-9]+/g)?.filter((word) => word.length > 2 && !stopWords.has(word)) || []);
  const source = normalise(text);
  return [...words].reduce((score, word) => score + (source.includes(word) ? 1 : 0), 0);
}

/** Retrieve a small amount of source content, keeping the model request within its account budget. */
export function planningChatContext(question: string, currentPage: string, locale: SiteLocale): string {
  if (/budget|bütçe|butce|tm1|planning|planlama|forecast|tahmin/i.test(question) && /cost|price|pricing|duration|how long|scope|discovery|maliyet|fiyat|süre|surer|sürer|kapsam|görüşme/i.test(question)) {
    const guide = buyerGuides.finance[locale];
    return `\nPUBLISHED PLANNING PROJECT QUESTIONS (${localizedPath("/services/financial-performance-intelligence#planning-project-scope", locale)}):\n${guide.questions.map((faq) => `${faq.question} ${faq.answer}`).join("\n")}`.slice(0, 1_600);
  }
  const pages = planningPages.filter((page) => page.path.startsWith("/tr/") === (locale === "tr"));
  const guide = pages.find((page) => page.kind === "article" && page.path === currentPage)
    || pages.filter((page) => page.kind === "article").map((page) => ({ page, score: relevance(question, `${page.title} ${page.description}`) })).filter(({ score }) => score >= 2).sort((a, b) => b.score - a.score)[0]?.page;
  if (guide) {
    const example = /example|illustrat|calculation|calculate|worked|örnek|ornek|hesap|katkı|katki|birim fark|tahmin ufku/i.test(question) ? planningExampleContext(guide.path, locale) : "";
    const content = example || guide.sections.map((section) => `${section.heading}: ${section.paragraphs.join(" ")}`).join("\n");
    return `\nPUBLISHED GUIDE: ${guide.title} (${guide.path})\n${content.slice(0, 1_600)}`;
  }
  if (!/budget|bütçe|butce|tm1|planning|planlama|forecast|tahmin/i.test(question)) return "";
  const service = pages.find((page) => page.kind === "service" && (/tm1|ibm|analytics/i.test(question) ? /ibm-planning-analytics$/.test(page.path) : /budget-planning$|butce-planlama$/.test(page.path)));
  return service ? `\nPUBLISHED PLANNING FAQS:\n${service.faqs.map((faq) => `${faq.question} ${faq.answer}`).join("\n").slice(0, 1_600)}` : "";
}

export function observabilityChatContext(question: string, currentPage: string, locale: SiteLocale): string {
  if (!/obserian|observability|gözlemlenebilir|gozlemlenebilir|data quality|veri kalitesi/i.test(question)
    && !/\/products\/obserian/.test(currentPage)) return "";
  const guide = buyerGuides.obserian[locale];
  const questions = guide.questions.map((faq) => ({ faq, score: relevance(question, `${faq.question} ${faq.answer}`) })).sort((a, b) => b.score - a.score).slice(0, 2);
  return `\nPUBLISHED OBSERIAN EXPLANATION (${localizedPath("/products/obserian#data-observability", locale)}):\n${guide.intro}\n${questions.map(({ faq }) => `${faq.question} ${faq.answer}`).join("\n")}`.slice(0, 1_600);
}

export function storyChatContext(question: string, currentPage: string, locale: SiteLocale, stories: SanitySuccessStory[]): string {
  const ranked = stories.map((story) => ({ story, score: localizedPath(`/use-cases/${story.slug}`, locale) === currentPage ? 100 : relevance(question, `${story.project} ${story.projectKey || ""} ${story.summary || ""}`) })).filter(({ score }) => score >= 2).sort((a, b) => b.score - a.score);
  const story = ranked[0]?.story;
  return story ? `\nPUBLISHED CASE: ${story.project} (${localizedPath(`/use-cases/${story.slug}`, locale)})\n${story.summary || ""}\n${story.results || ""}`.slice(0, 1_600) : "";
}
