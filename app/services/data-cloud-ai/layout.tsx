import type { Metadata } from "next";
import DetailStructuredData from "@/components/website/DetailStructuredData";
import { createPageMetadata } from "@/lib/seo";

const description = "Modernize enterprise data platforms with cloud architecture, data engineering, governance, DataOps, predictive AI and generative AI services from Ereteam.";

export const metadata: Metadata = createPageMetadata({
  title: "Data, Cloud and AI Consulting",
  description,
  path: "/services/data-cloud-ai",
  image: "/images/editorial/service-data-ai-v2.png",
  keywords: ["data cloud AI consulting", "data engineering consulting", "data governance services", "generative AI consulting"],
});

export default function DataCloudAiLayout({ children }: { children: React.ReactNode }) {
  return <><DetailStructuredData path="/services/data-cloud-ai" />{children}</>;
}
