import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PlanningPage from "@/components/website/PlanningPage";
import { planningPage, planningPages } from "@/lib/website/planning";
import { createPageMetadata } from "@/lib/seo";
type Props = { params: Promise<{ solution: string }> };
export function generateStaticParams() { return planningPages.filter((p) => p.path.startsWith("/services/")).map((p) => ({ solution: p.path.split("/").at(-1)! })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { solution } = await params; const page = planningPage(`/services/${solution}`); if (!page) return {};
  const tr = planningPages.find((p) => p.english === page.path);
  return createPageMetadata({ title: page.title, description: page.description, path: page.path, languages: tr ? { "en": page.path, "tr-TR": tr.path, "x-default": page.path } : undefined });
}
export default async function SolutionPage({ params }: Props) { const { solution } = await params; const page = planningPage(`/services/${solution}`); if (!page) notFound(); return <PlanningPage page={page} />; }
