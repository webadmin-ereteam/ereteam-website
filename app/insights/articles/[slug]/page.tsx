import { ArticleLanguage } from "@/components/layout/PageLanguage";
import { localizedPath } from "@/lib/website/locales";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound, permanentRedirect } from "next/navigation";
import ArticleShareActions from "@/components/insights/ArticleShareActions";
import JsonLd from "@/components/seo/JsonLd";
import { absoluteUrl, breadcrumbSchema, createPageMetadata, SITE_URL } from "@/lib/seo";
import { articleTopic, articleExpertiseLinks } from "@/lib/website/expertise-links";
import { articleForRequest } from "@/lib/website/article-request";
export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { article, unavailable } = await articleForRequest(slug);
  if (!article && unavailable) return { title: "Article temporarily unavailable" };
  if (!article) return { title: "Article Not Found", robots: { index: false, follow: false } };
  const metadata = createPageMetadata({
    title: article.title,
    description: article.excerpt || "Read the latest Ereteam perspective.",
    path: `/insights/articles/${article.slug}`,
    image: article.image,
    locale: article.language === "tr" ? "tr_TR" : "en_US",
  });
  return { ...metadata, openGraph: { ...metadata.openGraph, type: "article", publishedTime: article.publishedAt, authors: [SITE_URL] } };
}

function formatDate(value?: string, locale = "en") {
  if (!value) return undefined;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
}

export default async function ArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const { article, alias, unavailable } = await articleForRequest(slug);
  if (!article) {
    if (alias && alias.slug !== slug) permanentRedirect(`/insights/articles/${alias.slug}`);
    if (unavailable) return (
      <section className="detail-hero bg-[#071A2A] pb-20 pt-40 text-white">
        <div className="site-container">
          <h1 className="text-3xl font-bold">This article is temporarily unavailable</h1>
          <p className="mt-4">Please try again in a moment or browse our other articles.</p>
          <div className="mt-6 flex flex-wrap gap-6 underline underline-offset-4">
            <a href={`/insights/articles/${encodeURIComponent(slug)}`}>Try again</a>
            <Link href="/insights/articles">All articles</Link>
          </div>
        </div>
      </section>
    );
    notFound();
  }
  const path = `/insights/articles/${article.slug}`;
  const topic = articleTopic(article.title);
  const finance = topic === "finance";
  const tr = article.language === "tr";

  const language = tr ? "tr" : "en";
  const directory = localizedPath("/insights/articles", language);
  return (
    <div className="detail-page" lang={tr ? "tr" : "en"}>
      <ArticleLanguage path={path} language={language} />
      <JsonLd data={[{
        "@context": "https://schema.org",
        "@type": "Article",
        headline: article.title,
        description: article.excerpt,
        image: article.image,
        datePublished: article.publishedAt,
        dateModified: article.modifiedAt || article.publishedAt,
        inLanguage: tr ? "tr-TR" : "en-US",
        author: { "@type": "Organization", name: article.author || "Ereteam", url: SITE_URL },
        publisher: { "@id": `${SITE_URL}/#organization` },
        mainEntityOfPage: absoluteUrl(path),
      }, breadcrumbSchema([{ name: tr ? "Ana sayfa" : "Home", path: tr ? "/tr" : "/" }, { name: tr ? "Makaleler" : "Articles", path: directory }, { name: article.title, path }])]} />

      <section className="detail-hero bg-[#071A2A] pb-14 pt-32 text-white lg:pb-20 lg:pt-40">
        <div className="site-container">
          <Link href={directory} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.12em] text-white/60 transition-colors hover:text-white"><ArrowLeft size={15} /> {tr ? "Tüm yazılar" : "All articles"}</Link>
          <div className="mt-10">
            <p className="site-kicker">{article.category || (tr ? "Ereteam makaleleri" : "Ereteam insight")}</p>
          </div>
          <h1 className="site-page-title site-page-title--compact mt-5 max-w-5xl">{article.title}</h1>
          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/60">
            {article.author && <span>{article.author}</span>}
            {formatDate(article.publishedAt, tr ? "tr" : "en") && <time dateTime={article.publishedAt}>{formatDate(article.publishedAt, tr ? "tr" : "en")}</time>}
          </div>
        </div>
      </section>

      <section className="bg-[#f9f7f2]">
        <div className="site-container grid gap-10 lg:grid-cols-[minmax(0,780px)_1fr] lg:gap-20">
          <article>
            <div className="soro-article-body" dangerouslySetInnerHTML={{ __html: article.content }} />
            <ArticleShareActions tr={tr} title={article.title} shareVersion={article.shareVersion} />
          </article>
          <aside className="border-t border-[#071A2A]/15 pt-6 lg:border-l lg:border-t-0 lg:pl-8" aria-label={tr ? "Yazı hakkında" : "Article information"}>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#8A4D25]">{tr ? "İlgili uzmanlık alanları" : "Related expertise"}</p>
            <p className="mt-4 text-sm leading-7 text-text-muted">{tr ? "Veri, bulut, yapay zekâ ve finansal planlama çalışmalarımızı inceleyin." : "Explore practical ideas from our work across enterprise data, cloud, AI and performance."}</p>
            <div className="mt-6 space-y-5 text-sm leading-7 text-brand-dark">
              {articleExpertiseLinks(topic, language).map((link) => link.href.startsWith("https:")
                ? <a key={link.href} className="block underline" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>
                : <Link key={link.href} className="block underline" href={localizedPath(link.href, language)}>{link.label}</Link>)}
            </div>
            <p className="mt-7 text-xs leading-6 text-text-muted">{tr ? "Bu yazı otomatik olarak yayımlanır. Güncel ürün özellikleri ve kullanım koşulları için üreticinin belgelerine bakın." : "This article is distributed through an automated publishing feed. Check current product capabilities and availability against the official vendor documentation."}</p>
            <Link href={localizedPath(finance ? "/contact?service=finance" : "/contact", language)} className="site-button mt-7" data-analytics-event={finance ? "planning_contact_click" : "contact_click"}>{tr ? "İletişime geçin" : "Start a conversation"}</Link>
          </aside>
        </div>
      </section>
    </div>
  );
}
