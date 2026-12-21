import { corporatePaths, localizedPath, QUALITY_GUIDE } from "@/lib/website/locales";
import { planningPages } from "@/lib/website/planning";
import { getAllSuccessStories } from "@/lib/sanity/queries";
import { caseStudySlug } from "@/lib/website/case-studies";
import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { websiteRevision, latestContentDate } from "@/lib/website/content-dates";
import { getLinkedInPosts } from "@/lib/linkedin";
import { getSoroArticles } from "@/lib/soro";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, stories, posts] = await Promise.all([getSoroArticles(), getAllSuccessStories(), getLinkedInPosts(false).catch(() => [])]);
  const socialDate = latestContentDate(websiteRevision("/social-media"), ...posts.map(post => post.publishedAt));
  const routes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: websiteRevision("/"), changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/about`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/about/company`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/about/careers`, lastModified: websiteRevision("/"), changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/services`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/services/data-cloud-ai`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/services/financial-performance-intelligence`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/services/marketing-intelligence`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/products`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/products/obserian`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/products/pharmeta`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/products/maturytics`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/partners`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/use-cases`, lastModified: websiteRevision("/"), changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/insights/articles`, lastModified: websiteRevision("/insights/articles"), changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/insights`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.8 },
    { url: SITE_URL + QUALITY_GUIDE, lastModified: websiteRevision(QUALITY_GUIDE), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/insights/guides`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/social-media`, lastModified: websiteRevision("/"), changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/contact`, lastModified: websiteRevision("/"), changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/privacy-policy`, lastModified: websiteRevision("/"), changeFrequency: "yearly", priority: 0.3 },
  ];

  const articleCollectionDate = latestContentDate(websiteRevision("/insights/articles"), ...articles.map((article) => article.modifiedAt || article.publishedAt));
  const storyCollectionDate = latestContentDate(websiteRevision("/use-cases"), ...stories.map((story) => story._updatedAt));

  return [
    ...routes.map((route) => {
      const path = route.url.replace(SITE_URL, "") || "/";
      const date = path === "/insights/articles" ? articleCollectionDate : path === "/use-cases" ? storyCollectionDate : path === "/social-media" ? socialDate : websiteRevision(path);
      return { ...route, lastModified: date, alternates: { languages: { en: route.url, "tr-TR": SITE_URL + localizedPath(path, "tr") } } };
    }),
    ...corporatePaths.map((path) => ({ url: SITE_URL + localizedPath(path, "tr"), lastModified: path === "/insights/articles" ? articleCollectionDate : path === "/use-cases" ? storyCollectionDate : path === "/social-media" ? socialDate : websiteRevision(path), alternates: { languages: { en: SITE_URL + path, "tr-TR": SITE_URL + localizedPath(path, "tr") } } })),
    ...planningPages.filter((page) => page.kind === "article").map((page) => ({ url: `${SITE_URL}${page.path}`, lastModified: new Date(page.updated), alternates: { languages: { en: SITE_URL + localizedPath(page.path, "en"), "tr-TR": SITE_URL + localizedPath(page.path, "tr") } } })),
    ...stories.flatMap((story) => ["en", "tr"].map((locale) => ({ url: `${SITE_URL}${locale === "tr" ? "/tr" : ""}/use-cases/${(story.slug || caseStudySlug(story.project))}`, ...(story._updatedAt ? { lastModified: new Date(story._updatedAt) } : {}), alternates: { languages: { en: `${SITE_URL}/use-cases/${story.slug || caseStudySlug(story.project)}`, "tr-TR": `${SITE_URL}/tr/use-cases/${story.slug || caseStudySlug(story.project)}` } } }))),
    ...articles.map((article) => ({
      url: `${SITE_URL}/insights/articles/${article.slug}`,
      ...((article.modifiedAt || article.publishedAt) ? { lastModified: new Date((article.modifiedAt || article.publishedAt)!) } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
