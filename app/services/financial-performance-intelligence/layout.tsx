import type { Metadata } from "next";
import DetailStructuredData from "@/components/website/DetailStructuredData";
import { createPageMetadata } from "@/lib/seo";

const description = "Transform FP&A, budgeting, forecasting and financial consolidation with Ereteam's IBM Planning Analytics and enterprise performance management expertise.";

export const metadata: Metadata = createPageMetadata({
  title: "IBM Planning Analytics, Budgeting & FP&A Consulting",
  description,
  path: "/services/financial-performance-intelligence",
  image: "/images/editorial/service-finance-v2.png",
  keywords: ["IBM Planning Analytics consulting", "TM1 consulting", "FP&A transformation", "financial consolidation consulting"],
});

export default function FinancialPerformanceLayout({ children }: { children: React.ReactNode }) {
  return <><DetailStructuredData path="/services/financial-performance-intelligence" />{children}</>;
}
