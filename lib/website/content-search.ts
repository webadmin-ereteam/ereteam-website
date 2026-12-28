import type { WebsiteArticle } from "./article-model";

export type ArticleTopic = "planning" | "observability";

/** Search original publications with either Turkish or English terms. */
export function searchText(value: string): string {
  return value.toLocaleLowerCase("tr-TR").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i")
    .replace(/\bveri\b/g, "data").replace(/\bgozlemlenebilir\w*/g, "observability")
    .replace(/\bkalite\w*/g, "quality").replace(/\byonetisim\w*/g, "governance")
    .replace(/\bbutce\w*/g, "budget").replace(/\bplanlama\w*/g, "planning")
    .replace(/\btahmin\w*/g, "forecast").replace(/\bpersonel\b/g, "workforce")
    .replace(/\bsoy agaci\b/g, "lineage").replace(/\baltin kayit\b/g, "golden record")
    .replace(/\bmutabakat\w*/g, "reconciliation")
    .replace(/\bbudget(?:ing|s)\b/g, "budget").replace(/\bforecast(?:ing|s)\b/g, "forecast");
}

export function matchesSearch(value: string, query: string): boolean {
  if (!query) return true;
  const terms = (searchText(query).match(/[a-z0-9]+/g) || []).filter((term) => !["ve", "ile", "icin", "and", "the", "a", "an"].includes(term));
  if (!terms.length) return true;
  const source = searchText(value);
  return terms.every((term) => source.includes(term));
}

export function articleMatchesTopic(article: Pick<WebsiteArticle, "title" | "excerpt">, topic?: string): boolean {
  const text = searchText(`${article.title} ${article.excerpt}`);
  if (topic === "planning") return /budget|planning|forecast|fp&a|tm1|actuarial|butce|planlama/i.test(text);
  if (topic === "observability") return /observability|data quality|data governance|data profiling|data cleansing|data lineage|data reconciliation|master data|ana data|\bmdm\b|obserian/i.test(text);
  return true;
}

const termsFor = (value: string) => (searchText(value).match(/[a-z0-9]+/g) || [])
  .filter(term => !["ve", "ile", "icin", "and", "the", "a", "an"].includes(term));

export function articleSearchScore(article: Pick<WebsiteArticle, "title" | "excerpt">, query: string): number {
  const terms = termsFor(query);
  if (!terms.length) return 1;
  const title = termsFor(article.title);
  const summary = termsFor(article.excerpt);
  const phrase = " " + terms.join(" ") + " ";
  if ((" " + title.join(" ") + " ").includes(phrase)) return 100;
  if (terms.every(term => title.includes(term))) return 80;
  if ((" " + summary.join(" ") + " ").includes(phrase)) return 60;
  if (terms.every(term => title.includes(term) || summary.includes(term))) return 40;
  return 0;
}

// Body matches are opt-in and must contain the complete phrase.
export function articleResults(articles: WebsiteArticle[], query: string, includeBody: boolean) {
  const phrase = termsFor(query).join(" ");
  if (!phrase) return articles;
  return articles.map(article => {
    const score = articleSearchScore(article, query);
    if (score || !includeBody) return { article, score };
    const body = " " + termsFor(article.plainContent).join(" ") + " ";
    return { article, score: body.includes(" " + phrase + " ") ? 10 : 0 };
  }).filter(row => row.score > 0).sort((a, b) => b.score - a.score).map(row => row.article);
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
