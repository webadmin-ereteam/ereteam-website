import { notFound, permanentRedirect } from "next/navigation";
import { getArticleByAlias } from "@/lib/soro";
export const dynamic = "force-dynamic";
export default async function OldBlogArticle({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params; const article = await getArticleByAlias(slug.join("/")) || await getArticleByAlias(slug.at(-1)!);
  if (!article) notFound(); permanentRedirect(`/insights/articles/${article.slug}`);
}
