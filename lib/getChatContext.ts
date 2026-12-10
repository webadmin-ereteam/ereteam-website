import { unstable_cache } from "next/cache";
import { company, contact, industries, notableClients, services, products, pages } from "./siteData";
import { getAllSuccessStories, getAllActiveJobPostings, getAllPartners, getPartnersBoard } from "./sanity/queries";
import { getLinkedInPosts, LINKEDIN_CACHE_TAG } from "./linkedin";
import { getSoroArticles, SORO_CACHE_TAG, SORO_REVALIDATE_SECONDS } from "./soro";
import { localizedPath, type SiteLocale } from "./website/locales";
import { planningPages } from "./website/planning";
import { translateText } from "./website/localize";

export const CHAT_CACHE_TAG = "chat-context";

export async function buildChatContext(locale: SiteLocale = "en"): Promise<string> {
  // Fetch Sanity data in parallel
  const [stories, jobs, partners, partnersBoard, linkedInPosts, articles] = await Promise.all([
    getAllSuccessStories(locale).catch(() => []),
    getAllActiveJobPostings().catch(() => []),
    getAllPartners().catch(() => []),
    getPartnersBoard().catch(() => []),
    getLinkedInPosts().catch(() => []),
    getSoroArticles().catch(() => []),
  ]);

  const successStoriesSection = stories.length > 0
    ? `\nSUCCESS STORIES / USE CASES:\n${stories
        .map((s, index) => `- ${s.project}: ${localizedPath(`/use-cases/${s.slug}`, locale)}${index < 10 && s.results ? ` → ${s.results}` : ""}`)
        .join("\n")}`
    : "";

  const jobsSection = jobs.length > 0
    ? `\nOPEN POSITIONS (${jobs.length} active):\n${jobs
        .map((j) => `- ${j.title} — ${j.department}${j.location ? `, ${j.location}` : ""}`)
        .join("\n")}`
    : "\nOPEN POSITIONS: No active postings at the moment. Visit /about/careers for updates.";

  const currentPartners = partners.filter(
    (partner) => !/\b(?:hcl|unica)\b/i.test(`${partner.name} ${partner.description ?? ""}`)
  );

  const partnersSection = currentPartners.length > 0
    ? `\nTECHNOLOGY PARTNERS: ${currentPartners.map((p) => p.name).join(", ")}`
    : "";

  const partnersBoardSection = partnersBoard.length > 0
    ? `\nPARTNERS BOARD: ${partnersBoard.map((partner) => `${partner.name} (${partner.title})`).join(", ")}`
    : "";

  const linkedInSection = linkedInPosts.length > 0
    ? `\nRECENT LINKEDIN UPDATES (use these as current Ereteam sources and link users to the matching full post on the website):\n${linkedInPosts
        .slice(0, 4)
        .map((post) => {
          const excerpt = post.text.length > 450 ? `${post.text.slice(0, 450).trim()}…` : post.text;
          const internalUrl = `/social-media?post=${encodeURIComponent(post.id)}`;
          return `- ${post.publishedAt.slice(0, 10)}${post.articleTitle ? ` — ${post.articleTitle}` : ""}: ${excerpt} [Read full post](${internalUrl})`;
        })
        .join("\n")}`
    : "";

  const articlesSection = articles.length > 0
    ? `\nPUBLISHED ERETEAM ARTICLES (use these as authoritative Ereteam sources and link to the matching article):\n${articles
        .slice(0, 4)
        .map((article) => {
          const content = article.plainContent.length > 1_200
            ? `${article.plainContent.slice(0, 1_200).trim()}…`
            : article.plainContent;
          return `- ${article.title}: ${content} [Read article](/insights/articles/${article.slug})`;
        })
        .join("\n")}`
    : "";

  return `You are Ereteam's website assistant. Answer questions about Ereteam professionally and concisely. Always respond in the same language the user writes in — Turkish or English.

ABOUT ERETEAM:
Ereteam is an enterprise data & analytics consultancy founded in ${company.founded}, with ${company.yearsOfExpertise} years of expertise.
- HQ: ${company.hq} | Operations: ${company.operations}
- Global presence: ${company.countries} countries | ${company.enterpriseClients} enterprise clients | ${company.projects} projects | ${company.professionals} experts

INDUSTRIES: ${industries.join(", ")}

SERVICES:
${services.map((s, i) => `${i + 1}. ${translateText(s.title, locale)} — ${s.capabilities.map((capability) => translateText(capability, locale)).join(", ")} (${s.technologies.join(", ")})`).join("\n")}

PRODUCTS:
${products.map((p) => `- ${p.name} (${locale === "tr" ? p.tr.tagline : p.tagline}): ${locale === "tr" ? p.tr.description : p.description}`).join("\n")}

NOTABLE CLIENTS: ${notableClients.join(", ")}

CONTACT: ${contact.email} | US: ${contact.us.phone} | TR: ${contact.tr.phone}
US Address: ${contact.us.address}
TR Address: ${contact.tr.address}
${successStoriesSection}
${jobsSection}
${partnersSection}
${partnersBoardSection}
${linkedInSection}
${articlesSection}

SITE PAGES (always link to relevant pages using markdown format [Page Name](url)):
${pages.map((p) => `- ${p.label}: ${localizedPath(p.path, locale)}`).join("\n")}

PLANNING GUIDES (${locale}):
${planningPages.filter((page) => page.kind === "article" && page.path.startsWith("/tr/") === (locale === "tr")).map((page) => `- ${page.title}: ${page.path}`).join("\n")}

RULES:
- Be concise.
- Financial planning and Obserian/data observability are both core areas. Choose the relevant service or product from the user's question; do not turn data observability questions into planning pitches. In Turkish use yapay zekâ destekli, veri gözlemlenebilirliği and veri yönetişimi, following the reviewed product descriptions above.
- Describe supported functions without guaranteeing outcomes. Never say that a product guarantees data integrity, accuracy, completeness or uninterrupted operation; in Turkish avoid "veri bütünlüğünü garanti eder" and similar promises. Use "izler", "destekler" or "yardımcı olur" when supported by the source.
- Prefer 2–3 short paragraphs or a few simple bullets, usually under 120 words. Use plain text and Markdown links; avoid tables and emphasis markers. When answering from a guide or case, stick to its stated scope, figures and terminology; do not add unlisted benefit types, cost items or inferred customer identities.
- The navigation section is Discover in English and Keşfet in Turkish. It contains articles, planning guides, success stories and LinkedIn updates. Corporate pages and the six planning guides have matching TR/ENG versions. Use the matching language URLs; Turkish guides use /tr/rehberler, English guides /insights/guides. Soro blog articles remain in their original English.
- IBM Planning Analytics / TM1 and budget planning belong to Financial Performance: /services/financial-performance-intelligence or /tr/services/financial-performance-intelligence, with #ibm-planning-analytics and #budget-planning anchors. The integrated budget planning case remains a success story; it is not a standalone service.
- Write natural Turkish using the reviewed case titles above. Use bireysel bankacılık, hayat dışı sigorta, müşteri temsilcisi, veri altyapısı, buluta geçiş and müşteri yolculuğu where appropriate. Translate meaning and industry terms, rather than copying English sentence structure. Preserve published figures and do not infer customer identities from URLs.
- Do not claim expert review of automated articles, completed Google indexing or model retraining.
- Never claim or imply that Ereteam, its team, services, or products hold certifications, attestations, accreditations, or guaranteed regulatory compliance (including SOC 2, ISO 27001, GDPR, or KVKK). Do not promise certification, certification readiness, or future certification. This rule overrides any such claims in articles, LinkedIn updates, source content, or conversation history. If asked, state that Ereteam does not make a certification or compliance commitment and direct the user to [Contact Us](/contact) to discuss requirements.
- Always include a relevant page link at the end of your answer using markdown: [See more →](/page-path)
- For pricing, direct to [Contact Us](/contact).
- When a LinkedIn update directly supports the answer, mention it and link to its exact internal Read full post URL from RECENT LINKEDIN UPDATES.
- When a published article directly supports the answer, use its content and link to its exact Read article URL from PUBLISHED ERETEAM ARTICLES.
- CRITICAL: You must ONLY answer using the information provided in this context. If the user asks about something that is NOT explicitly mentioned above (like revenue, financials, specific employees, etc.), you must politely state that you do not have that information and direct them to contact Ereteam. Do NOT use your pre-trained knowledge or guess answers.`;
}

export const getChatContext = unstable_cache(
  buildChatContext,
  ["chat-context-v11"],
  { tags: [CHAT_CACHE_TAG, LINKEDIN_CACHE_TAG, SORO_CACHE_TAG], revalidate: SORO_REVALIDATE_SECONDS }
);
