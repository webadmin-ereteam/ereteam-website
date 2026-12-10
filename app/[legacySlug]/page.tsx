import { notFound, permanentRedirect } from "next/navigation";
import { getArticleByAlias } from "@/lib/soro";
export const dynamic = "force-dynamic";
export default async function LegacyArticle({ params }: { params: Promise<{ legacySlug: string }> }) {
  const { legacySlug } = await params; const article = await getArticleByAlias(legacySlug);
  if (!article) notFound(); permanentRedirect(`/insights/articles/${article.slug}`);
}
