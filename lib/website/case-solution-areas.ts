import mapping from "@/content/website/case-solution-areas.json";
import { caseStudySlug } from "./case-studies";

export const solutionAreas = [
  { value: "data-ai", label: "Data / AI" },
  { value: "finance", label: "Financial Planning" },
  { value: "marketing", label: "Marketing Analytics" },
] as const;

export type SolutionArea = typeof solutionAreas[number]["value"];

/** Explicit, user-reviewed assignments; new CMS stories remain unassigned. */
export function caseSolutionArea(story: { slug?: string; projectKey?: string; project: string }): SolutionArea | undefined {
  const slug = story.slug || caseStudySlug(story.projectKey || story.project);
  if (!Object.hasOwn(mapping, slug)) return undefined;
  return mapping[slug as keyof typeof mapping] as SolutionArea;
}
