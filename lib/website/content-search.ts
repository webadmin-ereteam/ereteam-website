import type { WebsiteArticle } from "./article-model";

export type ArticleTopic = "planning" | "observability";

/** Search original English publications with either Turkish or English terms. */
export function searchText(value: string): string {
  return value.toLocaleLowerCase("tr-TR").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i")
    .replace(/\bveri\b/g, "data").replace(/\bgozlemlenebilir\w*/g, "observability")
    .replace(/\bkalite\w*/g, "quality").replace(/\byonetisim\w*/g, "governance")
    .replace(/\bbutce\w*/g, "budget").replace(/\bplanlama\w*/g, "planning")
    .replace(/\btahmin\w*/g, "forecast").replace(/\bpersonel\b/g, "workforce");
}

export function matchesSearch(value: string, query: string): boolean {
  if (!query) return true;
  const terms = (searchText(query).match(/[a-z0-9]+/g) || []).filter((term) => !["ve", "ile", "icin", "and", "the", "a", "an"].includes(term));
  if (!terms.length) return true;
  const source = searchText(value);
  return terms.every((term) => source.includes(term));
}

export function articleMatchesTopic(article: Pick<WebsiteArticle, "title" | "excerpt">, topic?: string): boolean {
  const text = `${article.title} ${article.excerpt}`;
  if (topic === "planning") return /budget|planning|forecast|fp&a|tm1|actuarial|butce|planlama/i.test(searchText(text));
  if (topic === "observability") return /observability|data quality|data governance|data profiling|data cleansing|data lineage|master data|\bmdm\b|obserian/i.test(text);
  return true;
}

export function articleSearchScore(article: Pick<WebsiteArticle, "title" | "excerpt">, query: string): number {
  const normalized = searchText(query).trim();
  const terms = normalized.match(/[a-z0-9]+/g) || [];
  const title = searchText(article.title);
  const excerpt = searchText(article.excerpt);
  return (normalized && title.includes(normalized) ? 30 : 0)
    + terms.filter((term) => title.includes(term)).length * 10
    + terms.filter((term) => excerpt.includes(term)).length * 3;
}

const questionStopWords = new Set(["what", "which", "does", "about", "your", "with", "have", "that", "this", "where", "there", "article", "articles", "explaining", "please", "specific", "link", "nasil", "hangi", "icin", "olan", "bir", "var", "bana", "bilgi", "verir", "misiniz", "yazi", "yazisi", "makale", "makaleniz", "ereteam"]);

export function relevantArticles(articles: WebsiteArticle[], question: string, currentPage: string): WebsiteArticle[] {
  const terms = [...new Set(searchText(question).match(/[a-z0-9]+/g) || [])].filter((term) => term.length > 2 && !questionStopWords.has(term));
  return articles.map((article) => {
    const title = searchText(article.title);
    const titleHits = terms.filter((term) => title.includes(term)).length;
    const excerpt = searchText(article.excerpt);
    const score = titleHits * 5 + terms.filter((term) => excerpt.includes(term)).length;
    const isCurrent = currentPage.split(/[?#]/)[0] === `/insights/articles/${article.slug}`;
    const specificHit = terms.some((term) => /^(obserian|pharmeta|maturytics|tm1|mdm)$/.test(term) && title.includes(term));
    return { article, score: isCurrent ? 1_000 : score, eligible: isCurrent || titleHits >= 2 || specificHit };
  }).filter((item) => item.eligible).sort((a, b) => b.score - a.score || (b.article.publishedAt || "").localeCompare(a.article.publishedAt || "")).slice(0, 3).map((item) => item.article);
}

export function articleChatContext(articles: WebsiteArticle[], question: string, currentPage: string): string {
  if (!articles.length) return "\nThe article archive is unavailable for this request. Do not claim that no matching article exists. Offer /insights/articles so the visitor can search the archive.";
  const matches = relevantArticles(articles, question, currentPage);
  return `\nPUBLISHED ARTICLE ARCHIVE: ${articles.length} articles are available at /insights/articles. Relevant published articles below were selected from the full archive, not only the newest posts. Link to the exact article requested when it appears below. A missing match does not prove that no such article exists; offer the article search rather than claiming the archive has no article.\n${matches.map((article) => `PUBLISHED ARTICLE: ${article.title} (/insights/articles/${article.slug})\n${article.plainContent.slice(0, 900)}`).join("\n")}`;
}
