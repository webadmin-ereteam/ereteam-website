import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd from "@/components/seo/JsonLd";
import { getAllSuccessStories } from "@/lib/sanity/queries";
import { caseStudySlug } from "@/lib/website/case-studies";
import { createPageMetadata, breadcrumbSchema, absoluteUrl, SITE_URL } from "@/lib/seo";
export const revalidate = 60;
type Props = {
    params: Promise<{
        slug: string;
    }>;
};
async function getStory(slug: string, locale: SiteLocale = "en") { return (await getAllSuccessStories(locale)).find((s) => (s.slug || caseStudySlug(s.project)) === slug); }
export async function generateStaticParams() { return (await getAllSuccessStories()).map((s) => ({ slug: s.slug || caseStudySlug(s.project) })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { slug } = await params; const s = await getStory(slug); if (!s)
    return {}; return createPageMetadata({ title: s.project, description: s.summary || `${s.industryLabel || s.industry} enterprise implementation by Ereteam.`, path: `/use-cases/${slug}` }); }
export default async function CaseStudy({ params, locale = "en" }: Props & {
    locale?: SiteLocale;
}) {
    const { slug } = await params;
    const s = await getStory(slug, locale);
    if (!s)
        notFound();
    const path = `/use-cases/${slug}`;
    const finance = /planning|consolidation|budget|financial/i.test(s.projectKey || s.project);
    return localizeTree(<div><JsonLd locale={locale} data={[{ "@context": "https://schema.org", "@type": "Article", headline: s.project, description: s.summary, mainEntityOfPage: absoluteUrl(path), inLanguage: locale === "tr" ? "tr-TR" : "en-US", author: { "@id": `${SITE_URL}/#organization` }, publisher: { "@id": `${SITE_URL}/#organization` }, ...(s._updatedAt ? { dateModified: s._updatedAt } : {}) }, breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Success stories", path: "/use-cases" }, { name: s.project, path }])]}/>
    <section className="bg-[#071A2A] pb-16 pt-36 text-white"><div className="site-container"><p className="site-kicker">{s.industryLabel || s.industry} · Published implementation</p><h1 className="site-page-title site-page-title--compact mt-5 max-w-5xl">{s.project}</h1><p className="site-page-lead mt-7 max-w-3xl text-white/75">{s.summary}</p></div></section>
    <article className="site-container grid gap-12 py-16 lg:grid-cols-[1.4fr_.6fr]">
      <div><h2 className="text-3xl font-semibold text-brand-dark">Implementation scope</h2><p className="mt-5 text-lg leading-8 text-text-body">{s.summary}</p>{s.results && <><h2 className="mt-10 text-3xl font-semibold text-brand-dark">Published outcome</h2><p className="mt-5 leading-8 text-text-body">{s.results}</p></>}<p className="mt-8 text-sm leading-7 text-text-muted">This summary describes the scope and outcomes published in Ereteam’s success-story collection. Results relate to this implementation and are not a forecast for another project. Customer identity and unpublished technical details are not disclosed here.</p></div>
      <aside className="border-l border-brand-dark/15 pl-7"><h2 className="text-xl font-semibold text-brand-dark">Technologies</h2><ul className="mt-4 space-y-3">{s.technologies?.map((t) => <li key={t}>{t}</li>)}</ul><h2 className="mt-8 text-xl font-semibold text-brand-dark">Related expertise</h2><Link href={finance ? "/services/financial-performance-intelligence#ibm-planning-analytics" : "/services/data-cloud-ai"} className="mt-4 block underline">{finance ? "IBM Planning Analytics consulting" : "Data, cloud and AI"}</Link>{finance && <Link href="/services/financial-performance-intelligence#budget-planning" className="mt-4 block underline">Budget planning</Link>}<Link href="/use-cases" className="mt-4 block underline">All success stories</Link><Link href="/contact" className="site-button mt-8">Discuss your project</Link></aside>
    </article></div>, locale);
}
