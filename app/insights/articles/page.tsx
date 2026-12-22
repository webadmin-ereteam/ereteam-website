import { localizeTree } from "@/lib/website/localize";
import { FINANCE_PATH, QUALITY_GUIDE, type SiteLocale } from "@/lib/website/locales";
/* eslint-disable @next/next/no-img-element -- RSS image hosts are dynamic and cannot be predeclared for Next/Image. */
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { articleMatchesTopic, articleResults, searchText } from "@/lib/website/content-search";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import JsonLd from "@/components/seo/JsonLd";
import { absoluteUrl, breadcrumbSchema, createPageMetadata, SITE_URL } from "@/lib/seo";
import { getSoroArticles } from "@/lib/soro";
export const dynamic = "force-dynamic";
type Props = {
    searchParams: Promise<{
        page?: string;
        topic?: string;
        q?: string; lang?: string; scope?: string;
    }>;
};
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
    const { page, topic, q, lang, scope } = await searchParams;
    const number = Math.max(1, Number.parseInt(page || "1", 10) || 1);
    return { ...createPageMetadata({ title: `Enterprise Data and Analytics Articles${number > 1 ? ` — Page ${number}` : ""}`, description: "Explore Ereteam articles on data, cloud, AI, budget planning, IBM Planning Analytics and enterprise performance.", path: `/insights/articles${number > 1 ? `?page=${number}` : ""}` }), ...((topic || q || lang || scope) ? { robots: { index: false, follow: true } } : {}) };
}
function formatDate(value: string | undefined, locale: SiteLocale) {
    if (!value)
        return undefined;
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
}
export default async function ArticlesPage({ searchParams, locale = "en" }: Props & {
    locale?: SiteLocale;
}) {
    const all = await getSoroArticles();
    const { page: rawPage, topic: rawTopic, q: rawQuery, lang, scope } = await searchParams;
    const topic = rawTopic === "planning" || rawTopic === "observability" ? rawTopic : undefined;
    const query = ((Array.isArray(rawQuery) ? rawQuery[0] : rawQuery) || "").trim().slice(0, 120);
    const tr = locale === "tr";
    const language = lang === "tr" || lang === "en" ? lang : undefined;
    const full = scope === "full";
    const matches = articleResults(all, query, full);
    const sameLanguage = matches.filter(a => !language || a.language === language);
    const filtered = sameLanguage.filter(a => articleMatchesTopic(a, topic));
    const articleUrl = (value: number, selectedTopic: string = topic || "", selectedLang: string = language || "") => {
      const search = new URLSearchParams();
      if (selectedTopic) search.set("topic", selectedTopic);
      if (selectedLang) search.set("lang", selectedLang);
      if (full) search.set("scope", "full");
      if (query) search.set("q", query);
      if (value > 1) search.set("page", String(value));
      return `/insights/articles${search.size ? `?${search}` : ""}`;
    };
    const totalPages = Math.max(1, Math.ceil(filtered.length / 12));
    const page = Math.min(totalPages, Math.max(1, Number.parseInt(rawPage || "1", 10) || 1));
    if (rawPage && (rawPage !== String(page) || page === 1))
        permanentRedirect(`${locale === "tr" ? "/tr" : ""}${articleUrl(page)}`);
    // Keep this card visible even when the feed omits or rotates its remote cover.
    const articles = filtered.slice((page - 1) * 12, page * 12).map(article =>
      article.slug === "master-data-management-neden-projelerde-zorlasir"
        ? { ...article, image: "/images/editorial/ana-veri-yonetimi.webp" }
        : article
    );
    const pageUrl = (value: number) => articleUrl(value);
    return localizeTree((<>
      <JsonLd locale={locale} data={[{
                "@context": "https://schema.org",
                "@type": "CollectionPage",
                "@id": `${absoluteUrl("/insights/articles")}#articles`,
                name: "Ereteam Articles",
                url: absoluteUrl("/insights/articles"),
                isPartOf: { "@id": `${SITE_URL}/#website` },
            }, breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Discover", path: "/insights" }, { name: "Articles", path: "/insights/articles" }])]}/>

      <section className="bg-[#071A2A] text-white pb-7 pt-24 lg:pb-10 lg:pt-32">
        <div className="site-container">
          <p className="site-kicker">{tr ? "Keşfet" : "Discover"}</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight text-white lg:text-6xl">{tr ? "Makaleler" : "Articles"}</h1>
          <form key={JSON.stringify([query, full])} action={tr ? "/tr/insights/articles" : "/insights/articles"} method="get" role="search" className="mt-5 max-w-3xl">
            {language && <input type="hidden" name="lang" value={language} />}
            {topic && <input type="hidden" name="topic" value={topic} />}
            <div className="flex gap-2">
            <label htmlFor="article-search" className="sr-only">Search articles</label>
            <input id="article-search" name="q" type="search" defaultValue={query} maxLength={120} placeholder="Search articles" className="min-h-12 min-w-0 flex-1 border border-[#071A2A]/25 bg-white px-4 text-base text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2" />
            <button type="submit" className="min-h-12 bg-[#e0a372] px-5 font-bold text-brand-dark hover:bg-[#f5bd91]">Search</button>
            </div>
            <label className="mt-3 inline-flex items-center gap-2 text-sm text-white">
              <input type="checkbox" name="scope" value="full" defaultChecked={full} className="size-4" />
              {tr ? "Makale metninde de ara" : "Include article text"}
            </label>
          </form>
        </div>
      </section>
      <section className="bg-[#f9f7f2] pb-16 pt-5 lg:pt-8">
        <div className="site-container">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-brand-dark/15 pb-4">
            <nav aria-label={tr ? "Konu" : "Article topics"} className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-brand-dark">
              {[["", tr ? "Tümü" : "All articles"], ["planning", tr ? "Planlama ve finans" : "Planning and finance"], ["observability", tr ? "Veri kalitesi ve gözlemlenebilirlik" : "Data quality and observability"]].map(([key, label]) =>
                <Link key={key} prefetch={false} className="border-b-2 border-transparent py-1 hover:text-[#8a4d25] aria-[current=page]:border-[#a75a26]" href={articleUrl(1,key)} aria-current={(topic || "") === key ? "page" : undefined}>{label}{!key && " (" + sameLanguage.length + ")"}</Link>)}
            </nav>
            <nav aria-label={tr ? "Makale dili" : "Article language"} className="inline-flex border border-brand-dark/20 text-sm font-medium">
              {[["", tr ? "Tüm diller" : "All languages"], ["tr","Türkçe"], ["en","English"]].map(([key, label]) =>
                <Link key={key} prefetch={false} data-no-localize href={(tr ? "/tr" : "") + articleUrl(1, topic || "", key)} aria-current={(language || "") === key ? "page" : undefined} className="px-3 py-2 text-brand-dark hover:bg-[#eee5d8] aria-[current=page]:bg-[#071A2A] aria-[current=page]:text-white">{label}</Link>)}
            </nav>
          </div>
          {(query || topic || language || full) && <p className="mb-4 text-sm text-brand-dark">{tr ? `${filtered.length} makale bulundu` : `${filtered.length} ${filtered.length === 1 ? "article" : "articles"} found`} · <Link href="/insights/articles" className="underline underline-offset-4">Clear filters</Link></p>}
          {(!language || language === locale) && /data (reconciliation|quality)|reconciliation/.test(searchText(query)) &&
            <p className="mb-5 text-sm text-brand-dark">{tr ? "Uygulama rehberi" : "Practical guide"} · <Link className="underline underline-offset-4" href={QUALITY_GUIDE}>{tr ? "Örnek siparişlerle veri mutabakatı" : "Reconcile sample order data"}</Link></p>}
          {(!language || language === locale) && /\btm1\b|ibm planning analytics/.test(searchText(query)) &&
            <p className="mb-5 text-sm text-brand-dark">{tr ? "İlgili hizmet" : "Related service"} · <Link className="underline underline-offset-4" href={FINANCE_PATH + "#ibm-planning-analytics"}>IBM Planning Analytics / TM1</Link></p>}
          {articles.length ? (<div className="grid border-l border-t border-[#071A2A]/15 md:grid-cols-2 lg:grid-cols-3">
              {articles.map((article) => (<Link prefetch={false} key={article.slug} href={`/insights/articles/${article.slug}`} className="group block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B96F38]" aria-label={tr ? `${article.title} yazısını oku` : `Read ${article.title}`}>
                  <article data-no-localize className="flex min-h-[360px] h-full flex-col overflow-hidden border-b border-r border-[#071A2A]/15 bg-white">
                    {article.image && <img src={article.image} alt="" className="aspect-[16/9] max-h-32 w-full sm:max-h-none border-b border-[#071A2A]/15 object-cover transition-transform duration-500 group-hover:scale-[1.01]" loading="lazy"/>}
                    <div className="flex flex-1 flex-col p-4 sm:p-6 lg:p-8">
                      <p className="text-[11px] font-bold uppercase tracking-[.14em] text-[#8A4D25]"><span lang={article.language || "en"}>{article.language === "tr" ? "Türkçe" : "English"}</span>{formatDate(article.publishedAt, locale) ? ` · ${formatDate(article.publishedAt, locale)}` : ""}</p>
                      <h2 lang={article.language} className="mt-3 text-xl sm:text-2xl font-semibold leading-tight tracking-[-.035em] text-brand-dark">{article.title}</h2>
                      {article.excerpt && <p lang={article.language} className="mt-4 line-clamp-3 text-[15px] leading-7 text-text-muted">{article.excerpt}</p>}
                      <span className="mt-auto inline-flex items-center gap-2 pt-7 text-xs font-bold uppercase tracking-[.12em] text-brand-dark transition-colors group-hover:text-[#8A4D25]">{tr ? "Yazıyı oku" : "Read article"} <ArrowRight size={15}/></span>
                    </div>
                  </article>
                </Link>))}
            </div>) : (<div className="border-y border-[#071A2A]/15 py-16 text-center">
              <p className="site-kicker">No results</p>
              <h2 className="site-display mx-auto mt-5 max-w-3xl text-4xl text-brand-dark sm:text-5xl">No articles match your search.</h2>
              <p className="mx-auto mt-5 max-w-xl text-text-muted">Try a different search or clear the filters.</p>
            </div>)}
          <nav aria-label="Article pagination" className="mt-10 flex flex-wrap items-center gap-4 text-sm text-brand-dark">
            {page > 1 && <Link prefetch={false} href={pageUrl(page - 1)} rel="prev" className="border border-brand-dark/20 px-5 py-3">Previous</Link>}
            <span>{tr ? `Sayfa ${page} / ${totalPages}` : `Page ${page} of ${totalPages}`}</span>
            {page < totalPages && <Link prefetch={false} href={pageUrl(page + 1)} rel="next" className="border border-brand-dark/20 px-5 py-3">Next</Link>}
          </nav>
        </div>
      </section>
    </>), locale);
}
