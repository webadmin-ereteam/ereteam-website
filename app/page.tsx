import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";
import HeroSection from "@/components/sections/HeroSection";
import StatsBar from "@/components/sections/StatsBar";
import { ObserianHighlight } from "@/components/website/ObserianFlow";
import StoryHighlight from "@/components/website/StoryHighlight";
import LogoTicker from "@/components/sections/LogoTicker";
import CTABanner from "@/components/sections/CTABanner";
import ServicesSection from "@/components/sections/ServicesSection";
import ProductsSection from "@/components/sections/ProductsSection";
import WorkSection from "@/components/sections/WorkSection";
import PartnersSection from "@/components/sections/PartnersSection";
import { createPageMetadata } from "@/lib/seo";
// Only the public English route. The Turkish router supplies its own locale.
export const dynamic = "force-static";
export const revalidate = 900;
export const metadata = createPageMetadata({
    languages: { en: "/", "tr-TR": "/tr", "x-default": "/" },
    title: "Ereteam | Where Data Comes Alive",
    description: "Ereteam is an enterprise data & analytics consultancy with 25 years of expertise. Data, Cloud & AI, Financial Performance Intelligence, and Marketing Intelligence.",
    path: "/",
    image: "/images/editorial/hero-data-ai.png",
    absoluteTitle: true,
    keywords: ["enterprise data analytics consulting", "AI consulting", "IBM Planning Analytics consulting", "marketing intelligence consulting"],
});
export default function HomePage({ locale = "en" }: {
    locale?: SiteLocale;
} = {}) {
    return localizeTree((<>
      <HeroSection locale={locale}
        planningHighlight={<StoryHighlight area="home" locale={locale} />}
        obserianHighlight={<ObserianHighlight locale={locale} />}
      />
      <ServicesSection locale={locale}/>
      <StatsBar locale={locale}/>
      <ProductsSection locale={locale}/>
      <WorkSection locale={locale}/>
      <PartnersSection locale={locale}/>
      <LogoTicker locale={locale}/>
      <CTABanner locale={locale}/>
    </>), locale);
}
