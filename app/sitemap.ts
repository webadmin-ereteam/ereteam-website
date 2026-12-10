import { planningPages } from "@/lib/website/planning";
import { getAllSuccessStories } from "@/lib/sanity/queries";
import { caseStudySlug } from "@/lib/website/case-studies";
import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { getSoroArticles } from "@/lib/soro";

const CORPORATE_UPDATED = new Date("2026-08-21T00:00:00.000Z");
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, stories] = await Promise.all([getSoroArticles(), getAllSuccessStories()]);
  const routes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: CORPORATE_UPDATED, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/about`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/about/company`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/about/careers`, lastModified: CORPORATE_UPDATED, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/services`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/services/data-cloud-ai`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/services/financial-performance-intelligence`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/services/marketing-intelligence`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/products`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/products/obserian`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/products/pharmeta`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/products/maturytics`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/partners`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/use-cases`, lastModified: CORPORATE_UPDATED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/insights/articles`, lastModified: new Date(), changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/social-media`, lastModified: CORPORATE_UPDATED, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/contact`, lastModified: CORPORATE_UPDATED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/privacy-policy`, lastModified: CORPORATE_UPDATED, changeFrequency: "yearly", priority: 0.3 },
  ];

  return [
    ...routes.map((route) => [SITE_URL, `${SITE_URL}/services/financial-performance-intelligence`, `${SITE_URL}/use-cases`].includes(route.url) ? { ...route, lastModified: new Date("2026-12-10T12:00:00Z") } : route),
    { url: `${SITE_URL}/tr`, lastModified: new Date("2026-12-10T12:00:00Z"), alternates: { languages: { en: SITE_URL, "tr-TR": `${SITE_URL}/tr` } } },
    ...planningPages.map((page) => ({ url: `${SITE_URL}${page.path}`, lastModified: new Date(page.updated), ...(page.english ? { alternates: { languages: { en: `${SITE_URL}${page.english}`, "tr-TR": `${SITE_URL}${page.path}` } } } : {}) })),
    ...stories.map((story) => ({ url: `${SITE_URL}/use-cases/${caseStudySlug(story.project)}`, ...(story._updatedAt ? { lastModified: new Date(story._updatedAt) } : {}) })),
    ...articles.map((article) => ({
      url: `${SITE_URL}/insights/articles/${article.slug}`,
      ...(article.publishedAt ? { lastModified: new Date(article.publishedAt) } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
