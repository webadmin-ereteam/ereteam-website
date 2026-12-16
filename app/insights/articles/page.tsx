import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";
/* eslint-disable @next/next/no-img-element -- RSS image hosts are dynamic and cannot be predeclared for Next/Image. */
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { articleMatchesTopic, articleSearchScore, matchesSearch } from "@/lib/website/content-search";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import JsonLd from "@/components/seo/JsonLd";
import { absoluteUrl, breadcrumbSchema, createPageMetadata, SITE_URL } from "@/lib/seo";
import { getSoroArticles } from "@/lib/soro";
export const dynamic = "force-dynamic";
type Props = {
    searchParams: Promise<{
        page?: string;
        topic?: string;
        q?: string;
    }>;
};
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
    const { page, topic, q } = await searchParams;
    const number = Math.max(1, Number.parseInt(page || "1", 10) || 1);
    return { ...createPageMetadata({ title: `Enterprise Data and Analytics Articles${number > 1 ? ` — Page ${number}` : ""}`, description: "Explore Ereteam articles on data, cloud, AI, budget planning, IBM Planning Analytics and enterprise performance.", path: `/insights/articles${number > 1 ? `?page=${number}` : ""}` }), ...((topic || q) ? { robots: { index: false, follow: true } } : {}) };
}
function formatDate(value?: string) {
    if (!value)
        return undefined;
    return new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
}
export default async function ArticlesPage({ searchParams, locale = "en" }: Props & {
    locale?: SiteLocale;
}) {
    const all = await getSoroArticles();
    const { page: rawPage, topic: rawTopic, q: rawQuery } = await searchParams;
    const topic = rawTopic === "planning" || rawTopic === "observability" ? rawTopic : undefined;
    const query = ((Array.isArray(rawQuery) ? rawQuery[0] : rawQuery) || "").trim().slice(0, 120);
    const filtered = all.filter((article) => articleMatchesTopic(article, topic) && matchesSearch(`${article.title} ${article.excerpt} ${article.plainContent}`, query));
    if (query) filtered.sort((a, b) => articleSearchScore(b, query) - articleSearchScore(a, query));
    const articleUrl = (value: number, selectedTopic: string | null = topic || null) => {
      const search = new URLSearchParams();
      if (selectedTopic) search.set("topic", selectedTopic);
      if (query) search.set("q", query);
      if (value > 1) search.set("page", String(value));
      return `/insights/articles${search.size ? `?${search}` : ""}`;
    };
    const totalPages = Math.max(1, Math.ceil(filtered.length / 12));
    const page = Math.min(totalPages, Math.max(1, Number.parseInt(rawPage || "1", 10) || 1));
    if (rawPage && (rawPage !== String(page) || page === 1))
        permanentRedirect(`${locale === "tr" ? "/tr" : ""}${articleUrl(page)}`);
    const articles = filtered.slice((page - 1) * 12, page * 12);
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

      <section className="site-overview-hero !min-h-[430px] !pb-10 !pt-24 overflow-hidden bg-[#071A2A] text-white lg:!min-h-[460px] lg:!pb-12 lg:!pt-28">
        <div className="site-container grid w-full items-center gap-8 lg:grid-cols-[1.25fr_.75fr] lg:gap-12">
          <div className="max-w-4xl">
            <p className="site-kicker">Ideas from the field</p>
            <h1 className="site-page-title site-page-title--compact mt-4">Insight for the decisions behind transformation.</h1>
            <p className="site-page-lead mt-5 max-w-2xl text-white/68">Practical perspectives on enterprise data, cloud, AI and performance—grounded in the systems we build and the outcomes they enable.</p>
          </div>
          <div className="border-t border-white/20 pt-6 lg:border-l lg:border-t-0 lg:pb-2 lg:pl-8 lg:pt-0">
            <BookOpen className="mb-5 text-[#D69A6E]" size={30} strokeWidth={1.5}/>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-white/60">Ereteam articles</p>
            <p className="mt-3 max-w-sm text-lg leading-7 text-white/82">Clear thinking for leaders turning complex data into confident action.</p>
          </div>
        </div>
      </section>

      <section className="bg-[#f9f7f2] py-14 lg:py-20">
        <div className="site-container">
          <form action={locale === "tr" ? "/tr/insights/articles" : "/insights/articles"} method="get" role="search" className="mb-7 flex flex-wrap gap-3">
            {topic && <input type="hidden" name="topic" value={topic} />}
            <label htmlFor="article-search" className="sr-only">Search articles</label>
            <input id="article-search" name="q" type="search" defaultValue={query} maxLength={120} placeholder="Search articles" className="min-h-12 min-w-0 flex-1 border border-[#071A2A]/25 bg-white px-4 text-base text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2" />
            <button type="submit" className="site-button">Search</button>
          </form>
          <nav aria-label="Article topics" className="mb-8 flex flex-wrap gap-x-6 gap-y-4 text-sm font-semibold text-brand-dark">
            <Link prefetch={false} href={articleUrl(1, null)} aria-current={!topic ? "page" : undefined}>All articles ({all.length})</Link>
            <Link prefetch={false} href={articleUrl(1, "planning")} aria-current={topic === "planning" ? "page" : undefined}>Planning and finance</Link>
            <Link prefetch={false} href={articleUrl(1, "observability")} aria-current={topic === "observability" ? "page" : undefined}>Data quality and observability</Link>
            <Link href="/insights/guides">Planning Guides</Link><a href="/insights/feed.xml">RSS feed</a>
          </nav>
          {(query || topic) && <p className="mb-6 text-sm text-text-muted">{locale === "tr" ? `${filtered.length} makale bulundu` : `${filtered.length} articles found`} · <Link href="/insights/articles" className="underline underline-offset-4">Clear filters</Link></p>}
          {locale === "tr" && <p className="mb-8 border-l-2 border-[#B96F38] pl-4 text-sm leading-7 text-text-muted">Blog yazıları özgün İngilizce içerikleriyle yayımlanır. Türkçe uygulama içerikleri için <Link href="/tr/rehberler" className="underline underline-offset-4">planlama rehberlerine</Link> göz atabilirsiniz.</p>}
          {articles.length ? (<div className="grid border-l border-t border-[#071A2A]/15 md:grid-cols-2 lg:grid-cols-3">
              {articles.map((article) => (<Link prefetch={false} key={article.slug} href={`/insights/articles/${article.slug}`} className="group block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B96F38]" aria-label={`Read ${article.title}`}>
                  <article lang={article.language || "en"} className="flex min-h-[360px] h-full flex-col overflow-hidden border-b border-r border-[#071A2A]/15 bg-white">
                    {article.image && <img src={article.image} alt="" className="aspect-[16/9] w-full border-b border-[#071A2A]/15 object-cover transition-transform duration-500 group-hover:scale-[1.01]" loading="lazy"/>}
                    <div className="flex flex-1 flex-col p-6 lg:p-8">
                      <p className="text-[11px] font-bold uppercase tracking-[.14em] text-[#8A4D25]">{article.category || "Insight"}{formatDate(article.publishedAt) ? ` · ${formatDate(article.publishedAt)}` : ""}</p>
                      <h2 className="mt-4 text-2xl font-semibold leading-tight tracking-[-.035em] text-brand-dark">{article.title}</h2>
                      {article.excerpt && <p className="mt-4 line-clamp-3 text-[15px] leading-7 text-text-muted">{article.excerpt}</p>}
                      <span className="mt-auto inline-flex items-center gap-2 pt-7 text-xs font-bold uppercase tracking-[.12em] text-brand-dark transition-colors group-hover:text-[#8A4D25]">Read article <ArrowRight size={15}/></span>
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
            <span>Page {page} of {totalPages}</span>
            {page < totalPages && <Link prefetch={false} href={pageUrl(page + 1)} rel="next" className="border border-brand-dark/20 px-5 py-3">Next</Link>}
          </nav>
        </div>
      </section>
    </>), locale);
}
