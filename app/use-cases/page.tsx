import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";
export const revalidate = 60;
import type { Metadata } from "next";
import { getAllSuccessStories } from "@/lib/sanity/queries";
import { caseStudySlug } from "@/lib/website/case-studies";
import UseCasesClient from "@/components/sections/UseCasesClient";
import { createPageMetadata } from "@/lib/seo";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema, collectionSchema } from "@/lib/seo";
import { Trophy } from "lucide-react";
import EditorialOverviewHero from "@/components/sections/EditorialOverviewHero";
export const metadata: Metadata = createPageMetadata({
    title: "Enterprise Data and Analytics Success Stories",
    description: "Explore Ereteam success stories across banking, insurance, telecom, pharma, retail and manufacturing, with measurable enterprise data and analytics outcomes.",
    path: "/use-cases",
    image: "/images/ai/usecases_bg.png",
    keywords: ["data analytics case studies", "IBM Planning Analytics success stories", "enterprise AI case studies", "marketing intelligence case studies"],
});
export default async function UseCasesPage({ locale = "en" }: {
    locale?: SiteLocale;
} = {}) {
    const stories = await getAllSuccessStories(locale);
    return localizeTree((<>
      <JsonLd locale={locale} data={[collectionSchema({ name: "Ereteam Success Stories", description: "Measurable enterprise data and analytics outcomes delivered by Ereteam.", path: "/use-cases", items: stories.filter((story) => story.industry !== "Government").map((story) => ({ name: story.project, path: `/use-cases/${story.slug || caseStudySlug(story.projectKey || story.project)}` })) }), breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Success Stories", path: "/use-cases" }])]}/>
      <EditorialOverviewHero eyebrow="Success stories" title="Proven impact across every industry." description="Over 25 years, we have delivered measurable outcomes for more than 100 enterprise organizations across banking, pharma, telecom, retail and beyond." railLabel={`${stories.length} documented outcomes`} railText="Evidence from real programs: faster planning, stronger governance and decisions made with greater confidence." icon={Trophy} locale={locale}/>
      <UseCasesClient stories={stories} locale={locale}/>
    </>), locale);
}
