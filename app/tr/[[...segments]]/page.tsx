import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import PlanningGuides from "@/components/website/PlanningGuides";
import PlanningPage from "@/components/website/PlanningPage";
import CaseStudy from "@/app/use-cases/[slug]/page";
import ArticlesPage from "@/app/insights/articles/page";
import SocialMediaPage from "@/app/social-media/page";
import { corporatePages } from "@/lib/website/page-registry";
import { consolidatedPaths, englishPath, languageAlternates } from "@/lib/website/locales";
import { createPageMetadata } from "@/lib/seo";
import { planningPage } from "@/lib/website/planning";
import { getAllSuccessStories } from "@/lib/sanity/queries";
import { caseStudySlug } from "@/lib/website/case-studies";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ segments?: string[] }>; searchParams: Promise<{ page?: string; topic?: string; post?: string }> };
async function route(params: Props["params"]) { const { segments = [] } = await params; return `/tr${segments.length ? `/${segments.join("/")}` : ""}`; }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const path = await route(params); const en = englishPath(path); const page = corporatePages[en];
  if (page) {
    const number = Math.max(1, Number.parseInt((await searchParams).page || "1", 10) || 1);
    return { ...createPageMetadata({ title: page.title + (en === "/insights/articles" && number > 1 ? ` – Sayfa ${number}` : ""), description: page.description, path: path + (en === "/insights/articles" && number > 1 ? `?page=${number}` : ""), image: page.image, absoluteTitle: en === "/", locale: "tr_TR", languages: languageAlternates(en + (en === "/insights/articles" && number > 1 ? `?page=${number}` : "")) }), ...((await searchParams).topic ? { robots: { index: false, follow: true } } : {}) };
  }
  if (en.startsWith("/use-cases/")) {
    const slug = en.slice("/use-cases/".length); const story = (await getAllSuccessStories("tr")).find((s) => (s.slug || caseStudySlug(s.projectKey || s.project)) === slug);
    return story ? createPageMetadata({ title: story.project, description: story.summary || story.project, path, locale: "tr_TR", languages: languageAlternates(en) }) : {};
  }
  if (path === "/tr/rehberler") return createPageMetadata({ title: "Finansal Planlama Rehberleri", description: "Kurumsal bütçe, rolling forecast, personel ve nakit akışı planlama rehberleri.", path, locale: "tr_TR" });
  const guide = planningPage(path);
  return guide && guide.kind !== "service" ? createPageMetadata({ title: guide.title, description: guide.description, path, locale: "tr_TR" }) : {};
}

export default async function TurkishPage({ params, searchParams }: Props) {
  const path = await route(params); if (consolidatedPaths[path]) permanentRedirect(consolidatedPaths[path]);
  const en = englishPath(path);
  if (en.startsWith("/insights/articles/")) permanentRedirect(en);
  if (en.startsWith("/use-cases/")) return <CaseStudy locale="tr" params={Promise.resolve({ slug: en.slice("/use-cases/".length) })} />;
  if (en === "/insights/articles") return <ArticlesPage locale="tr" searchParams={searchParams} />;
  if (en === "/social-media") return <SocialMediaPage locale="tr" searchParams={searchParams} />;
  if (path === "/tr/rehberler") return <PlanningGuides />;
  const Component = corporatePages[en]?.component;
  if (Component) return <Component locale="tr" />;
  const guide = planningPage(path); if (!guide || guide.kind === "service") notFound();
  return <PlanningPage page={guide} locale="tr" />;
}
