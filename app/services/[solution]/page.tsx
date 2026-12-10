import { notFound, permanentRedirect } from "next/navigation";
import { consolidatedPaths } from "@/lib/website/locales";
export default async function SolutionPage({ params }: { params: Promise<{ solution: string }> }) {
  const { solution } = await params;
  const destination = consolidatedPaths[`/services/${solution}`];
  if (destination) permanentRedirect(destination);
  notFound();
}
