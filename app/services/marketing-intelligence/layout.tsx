import type { Metadata } from "next";
import DetailStructuredData from "@/components/website/DetailStructuredData";
import { createPageMetadata } from "@/lib/seo";

const description = "Build measurable omnichannel customer engagement with campaign management, real-time decisioning, journey analytics and marketing operations expertise.";

export const metadata: Metadata = createPageMetadata({
  title: "Marketing Intelligence Consulting",
  description,
  path: "/services/marketing-intelligence",
  image: "/images/editorial/service-marketing-v2.png",
  keywords: ["marketing intelligence consulting", "campaign management consulting", "next best offer", "customer journey analytics"],
});

export default function MarketingIntelligenceLayout({ children }: { children: React.ReactNode }) {
  return <><DetailStructuredData path="/services/marketing-intelligence" />{children}</>;
}
