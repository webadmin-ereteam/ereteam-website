import { cache } from "react";
import { caseSolutionArea, type SolutionArea } from "@/lib/website/case-solution-areas";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getAllSuccessStories } from "@/lib/sanity/queries";
import { localizedPath, type SiteLocale } from "@/lib/website/locales";
import { highlights, storyHighlight } from "@/lib/website/story-highlights";
import styles from "./StoryHighlight.module.css";

// Both sections share a request. A CMS outage must not take the page down.
export const storiesForPage = cache((locale: SiteLocale) => getAllSuccessStories(locale).catch(() => []));

export function Duration({ result }: { result: NonNullable<ReturnType<typeof storyHighlight>> }) {
  return (
    <div className={styles.duration}>
      <span className="sr-only">{result.sentence}</span>
      <span aria-hidden="true">{result.before} <small>{result.unit}</small></span>
      <i aria-hidden="true" />
      <span aria-hidden="true">{result.after} <small>{result.days}</small></span>
    </div>
  );
}

export default async function StoryHighlight({ area, locale }: {
  area: keyof typeof highlights;
  locale: SiteLocale;
}) {
  const { slug } = highlights[area];
  const stories = await storiesForPage(locale);
  const story = stories.find(s => s.slug === slug);
  if (!story) return null;
  const result = storyHighlight(story, locale);
  if (!result) return null;
  const tr = locale === "tr";
  return (
    <aside className="border-b border-brand-dark/15 bg-[#f3f0e8] text-brand-dark" data-case={slug}>
      <Link href={localizedPath("/use-cases/" + slug, locale)} className={`site-container group ${styles.strip}`}>
        <div>
          <div className="site-kicker">{story.industryLabel || story.industry} · {tr ? "Başarı hikâyesi" : "Case study"}</div>
          <div className="mt-2 text-2xl font-semibold leading-tight tracking-tight lg:text-[1.7rem]">{result.label}</div>
        </div>
        <Duration result={result} />
        <span className="inline-flex min-h-11 items-center gap-3 font-semibold underline underline-offset-[6px] group-hover:text-[var(--copper-ink)]">
          {tr ? "Projeyi inceleyin" : "Read the case study"} <ArrowUpRight size={17} aria-hidden />
        </span>
      </Link>
    </aside>
  );
}

export async function RelatedStories({ area, locale }: { area: SolutionArea; locale: SiteLocale }) {
  const stories = (await storiesForPage(locale)).filter(s =>
    s.slug && s.slug !== highlights.home.slug && s.slug !== highlights[area].slug && caseSolutionArea(s) === area
  ).slice(0, 3);
  const tr = locale === "tr";
  return (
    <section className="text-brand-dark">
      <div className="site-container">
        <div className="flex flex-wrap items-baseline justify-between gap-5">
          <h2>{tr ? "İlgili projeler" : "Related projects"}</h2>
          <Link href={localizedPath("/use-cases?solution=" + area, locale)} className="font-medium underline underline-offset-4">
            {tr ? "Bu alandaki tüm projeler" : "All projects in this area"}
          </Link>
        </div>
        <div className="mt-7 divide-y divide-brand-dark/20 border-y border-brand-dark/20">
          {stories.map(s => (
            <Link className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 py-6 md:grid-cols-[1fr_3fr_auto]"
              key={s.slug} href={localizedPath("/use-cases/" + s.slug, locale)}>
              <span className="text-sm text-[var(--copper-ink)]">{s.industryLabel || s.industry}</span>
              <span className="col-start-1 text-xl font-medium leading-tight tracking-tight group-hover:underline md:col-start-2">{s.project}</span>
              <ArrowUpRight className="col-start-2 row-span-2 row-start-1 md:col-start-3 md:row-span-1" aria-hidden />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
