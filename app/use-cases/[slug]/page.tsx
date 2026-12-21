import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Duration } from "@/components/website/StoryHighlight";
import { storyHighlight } from "@/lib/website/story-highlights";
import JsonLd from "@/components/seo/JsonLd";
import { getAllSuccessStories } from "@/lib/sanity/queries";
import { caseStudySlug } from "@/lib/website/case-studies";
import { caseExpertiseLinks } from "@/lib/website/expertise-links";
import { caseDescription, createPageMetadata, breadcrumbSchema, absoluteUrl, SITE_URL } from "@/lib/seo";
export const dynamic = "force-static";
export const revalidate = 3600;
type Props = {
    params: Promise<{
        slug: string;
    }>;
};
async function getStory(slug: string, locale: SiteLocale = "en") { return (await getAllSuccessStories(locale)).find((s) => (s.slug || caseStudySlug(s.project)) === slug); }
export async function generateStaticParams() { return (await getAllSuccessStories()).map((s) => ({ slug: s.slug || caseStudySlug(s.project) })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { slug } = await params; const s = await getStory(slug); if (!s)
    return {}; return createPageMetadata({ title: s.project, description: caseDescription(slug, "en", s.summary || `${s.industryLabel || s.industry} enterprise implementation by Ereteam.`), path: `/use-cases/${slug}` }); }
export default async function CaseStudy({ params, locale = "en" }: Props & {
    locale?: SiteLocale;
}) {
    const { slug } = await params;
    const s = await getStory(slug, locale);
    if (!s)
        notFound();
    const tr = locale === "tr";
    const result = storyHighlight(s, locale);
    const outcome = result ? result.remaining : s.results;
    const path = `/use-cases/${slug}`;
    const expertise = caseExpertiseLinks({ ...s, slug });
    return localizeTree(<div><JsonLd locale={locale} data={[{ "@context": "https://schema.org", "@type": "Article", headline: s.project, description: s.summary, mainEntityOfPage: absoluteUrl(path), inLanguage: locale === "tr" ? "tr-TR" : "en-US", author: { "@id": `${SITE_URL}/#organization` }, publisher: { "@id": `${SITE_URL}/#organization` }, ...(s._updatedAt ? { dateModified: s._updatedAt } : {}) }, breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Success stories", path: "/use-cases" }, { name: s.project, path }])]}/>
    <section className="bg-[#071A2A] pb-12 pt-28 text-white lg:pb-16 lg:pt-36">
      <div className={result ? "site-container grid items-center gap-9 lg:grid-cols-[1.4fr_1fr] lg:gap-12" : "site-container"}>
        <div>
          <p className="site-kicker">{s.industryLabel || s.industry} · {tr ? "Başarı hikâyesi" : "Case study"}</p>
          <h1 className="site-page-title site-page-title--compact mt-5 max-w-5xl">{s.project}</h1>
        </div>
        {result && <div className="min-w-0 border-t border-white/25 pt-6 lg:border-l lg:border-t-0 lg:py-5 lg:pl-10">
          <p className="mb-4 text-xl font-medium">{result.label}</p>
          <Duration result={result} />
        </div>}
      </div>
    </section>
    <article className="site-container grid gap-10 py-10 lg:grid-cols-[1.4fr_.6fr] lg:gap-16 lg:py-16">
      <div>
        {s.summary && <>
          <h2 className="text-3xl font-semibold text-brand-dark">Implementation scope</h2>
          <p className="mt-4 text-lg leading-8 text-text-body">{s.summary}</p>
        </>}
        {outcome && <>
          <h2 className="mt-8 text-3xl font-semibold text-brand-dark">{result ? (tr ? "Diğer sonuçlar" : "Other outcomes") : "Published outcome"}</h2>
          <p className="mt-4 text-lg leading-8 text-text-body">{outcome}</p>
        </>}
        <p className="mt-8 border-t border-brand-dark/15 pt-5 text-sm leading-7 text-text-muted">
          {tr ? "Bu sonuçlar yalnızca bu projeye aittir. Müşteri adı ve kamuya açık olmayan teknik ayrıntılar paylaşılmamıştır."
            : "These results apply only to this project. The customer’s name and unpublished technical details remain confidential."}
        </p>
      </div>
      <aside className="border-l border-brand-dark/15 pl-7"><h2 className="text-xl font-semibold text-brand-dark">Technologies</h2><ul className="mt-4 space-y-3">{s.technologies?.map((t) => <li key={t}>{t}</li>)}</ul><h2 className="mt-8 text-xl font-semibold text-brand-dark">Related expertise</h2>{expertise.map((link) => <Link key={link.href} href={link.href} className="mt-4 block underline">{link.label}</Link>)}<Link href="/use-cases" className="mt-4 block underline">All success stories</Link><Link href="/contact" className="site-button mt-8">Discuss your project</Link></aside>
    </article></div>, locale);
}
