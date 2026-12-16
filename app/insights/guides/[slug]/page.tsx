import { notFound } from "next/navigation";
import PlanningPage from "@/components/website/PlanningPage";
import { planningPage, planningPages } from "@/lib/website/planning";
import { createPageMetadata } from "@/lib/seo";
type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-static";
export function generateStaticParams() { return planningPages.filter((page) => page.path.startsWith("/insights/guides/")).map((page) => ({ slug: page.path.split("/").pop()! })); }
export async function generateMetadata({ params }: Props) {
  const { slug } = await params; const page = planningPage(`/insights/guides/${slug}`);
  return page ? createPageMetadata({ title: page.title, description: page.description, path: page.path }) : {};
}
export default async function Guide({ params }: Props) {
  const { slug } = await params; const page = planningPage(`/insights/guides/${slug}`);
  if (!page || page.kind !== "article") notFound();
  return <PlanningPage page={page} />;
}
