import type { Metadata } from "next";
import DetailStructuredData from "@/components/website/DetailStructuredData";
import { createPageMetadata } from "@/lib/seo";

const description = "IBM Planning Analytics and TM1 consulting for enterprise budgeting, rolling forecasts, workforce planning and financial consolidation. Scope your project with Ereteam.";

export const metadata: Metadata = createPageMetadata({
  title: "IBM Planning Analytics & Budget Planning Consulting",
  description,
  path: "/services/financial-performance-intelligence",
  image: "/images/editorial/service-finance-v2.png",
  keywords: ["IBM Planning Analytics consulting", "TM1 consulting", "FP&A transformation", "financial consolidation consulting"],
});

export default function FinancialPerformanceLayout({ children }: { children: React.ReactNode }) {
  return <><DetailStructuredData path="/services/financial-performance-intelligence" />{children}</>;
}
