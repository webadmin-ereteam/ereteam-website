import PlanningGuides from "@/components/website/PlanningGuides";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema, createPageMetadata } from "@/lib/seo";
import type { SiteLocale } from "@/lib/website/locales";
export const dynamic = "force-static";
export const metadata = createPageMetadata({ title: "Financial Planning Guides", description: "Practical guides to enterprise budgeting, rolling forecasts, scenario planning, workforce budgeting and cash flow planning.", path: "/insights/guides" });
export default function Guides({ locale = "en" }: { locale?: SiteLocale } = {}) {
  return <><JsonLd locale={locale} data={breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Discover", path: "/insights" }, { name: "Planning Guides", path: "/insights/guides" }])} /><PlanningGuides locale={locale} /></>;
}
