import { createHash } from "node:crypto";
import sanitizeHtml from "sanitize-html";
import { decode } from "he";

export type WebsiteArticle = {
  language?: "en" | "tr";
  id: string; title: string; slug: string; excerpt: string; content: string;
  plainContent: string; publishedAt?: string; modifiedAt?: string; author?: string; category?: string;
  image?: string; sourceUrl?: string; aliases: string[]; shareVersion: string;
};
export type ArticleHeader = Omit<WebsiteArticle, "content" | "plainContent">;
export type FeedArticle = {
  title?: string; guid?: string; link?: string; fullContent?: string; content?: string;
  contentSnippet?: string; summary?: string; description?: string; isoDate?: string;
  pubDate?: string; creator?: string; author?: string; categories?: string[];
  enclosure?: { url?: string }; media?: { $?: { url?: string } };
};
export const articleSlug = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ı/g, "i").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 90);
export const articleText = (value = "") => decode(sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} })).replace(/\s+/g, " ").trim();
export const detectArticleLanguage = (text: string): "en" | "tr" => (text.match(/\b(ve|bir|ile|için|olarak|bütçe|planlama|tahmin|finansal)\b/gi) || []).length >= 5 ? "tr" : "en";
export const articleHash = (value: string) => createHash("sha256").update(value).digest("hex");
export function sourceAlias(value?: string) {
  try {
    const url = new URL(value || "");
    if (!["ereteam.com", "www.ereteam.com"].includes(url.hostname) || !["https:", "http:"].includes(url.protocol)) return undefined;
    return decodeURIComponent(url.pathname).replace(/^\/+|\/+$/g, "");
  } catch { return undefined; }
}
export function articleVersion(title: string, excerpt: string, content: string, image?: string, publishedAt?: string) {
  return articleHash(JSON.stringify([title, excerpt, content, image, publishedAt])).slice(0, 12);
}

// Only these fields are pure functions of the RSS input. URL ownership and
// revision dates always depend on the latest available archive.
export function prepareArticles(items: FeedArticle[]) {
  return items.filter((item) => item.title).map((item) => {
    const title = articleText(item.title);
    const id = articleHash(item.guid || item.link || title);
    const base = articleSlug(title) || "article";
    const raw = item.fullContent || item.content || item.summary || item.description || "";
    const plainContent = articleText(raw);
    // RSS contentSnippet can contain an image caption rather than a description.
    const description = articleText(item.summary || item.description);
    const excerpt = (description.length >= 70 && description.length <= 240 ? description : plainContent).slice(0, 160).replace(/\s+\S*$/, "").trim();
    const date = new Date(item.isoDate || item.pubDate || "");
    const publishedAt = Number.isNaN(date.getTime()) ? undefined : date.toISOString();
    const image = item.enclosure?.url || item.media?.$?.url || raw.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
    const content = sanitizeHtml(raw, {
      allowedTags: [...sanitizeHtml.defaults.allowedTags, "article", "section", "figure", "figcaption", "img"],
      allowedAttributes: { a: ["href", "title", "target", "rel"], img: ["src", "alt", "title", "width", "height", "loading"] },
      allowedSchemes: ["http", "https", "mailto"],
      transformTags: { h1: "h2", a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }), img: sanitizeHtml.simpleTransform("img", { loading: "lazy" }) },
    });
    return { id, title, base, excerpt, content, plainContent, publishedAt, language: detectArticleLanguage(`${title} ${plainContent}`),
      author: articleText(item.creator || item.author) || "Ereteam", category: item.categories?.[0] ? articleText(item.categories[0]) : undefined,
      image, sourceUrl: item.link, shareVersion: articleVersion(title, excerpt, content, image, publishedAt) };
  });
}

export function reconcileArticles(items: ReturnType<typeof prepareArticles>, stored: ArticleHeader[]): WebsiteArticle[] {
  const byId = new Map(stored.map((a) => [a.id, a]));
  const bySource = new Map(stored.filter((a) => a.sourceUrl).map((a) => [a.sourceUrl, a]));
  const slugs = new Map(stored.map((a) => [a.slug, a.id]));
  return items.map(({ base, ...item }) => {
    const previous = byId.get(item.id) || bySource.get(item.sourceUrl);
    const id = previous?.id || item.id;
    const slug = previous?.slug || (slugs.has(base) && slugs.get(base) !== id ? `${base}-${id.slice(0, 8)}` : base);
    slugs.set(slug, id);
    const publishedAt = item.publishedAt || previous?.publishedAt;
    const shareVersion = publishedAt === item.publishedAt ? item.shareVersion :
      articleVersion(item.title, item.excerpt, item.content, item.image, publishedAt);
    const modifiedAt = previous && previous.shareVersion !== shareVersion ? new Date().toISOString() : previous?.modifiedAt || publishedAt;
    return { ...item, id, slug, publishedAt, modifiedAt, shareVersion,
      aliases: [...new Set([...(previous?.aliases || []), sourceAlias(item.sourceUrl), slug, base].filter((x): x is string => Boolean(x)))] };
  });
}

export function normalizeArticles(items: FeedArticle[], stored: ArticleHeader[] = []): WebsiteArticle[] {
  return reconcileArticles(prepareArticles(items), stored);
}

export function mergeArticles<T extends ArticleHeader>(stored: T[], incoming: T[]) {
  return [...new Map([...stored, ...incoming].map((a) => [a.id, a])).values()]
    .sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || "") || a.slug.localeCompare(b.slug));
}
