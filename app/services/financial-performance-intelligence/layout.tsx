import buyerGuides from "@/content/website/buyer-guides.json";
import type { Metadata } from "next";
import DetailStructuredData from "@/components/website/DetailStructuredData";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "IBM Planning Analytics & Budget Planning Consulting",
  description: buyerGuides.finance.en.description,
  path: "/services/financial-performance-intelligence",
  image: "/images/editorial/service-finance-v2.png",
  keywords: ["IBM Planning Analytics consulting", "TM1 consulting", "FP&A transformation", "financial consolidation consulting"],
});

export default function FinancialPerformanceLayout({ children }: { children: React.ReactNode }) {
  return <><DetailStructuredData path="/services/financial-performance-intelligence" />{children}</>;
}
