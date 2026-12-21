import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";

import Link from "next/link";
import StoryHighlight, { RelatedStories } from "@/components/website/StoryHighlight";
import ServiceDetailHero from "@/components/detail/ServiceDetailHero";
import { DeliveryEditorial, ServiceAreasEditorial } from "@/components/detail/ServiceEditorialSections";
const serviceAreas = [
    {
        title: "Multichannel Campaign Management",
        content: "Coordinate email and SMS campaigns with offers on the web, in mobile apps and through the contact center. Set rules for who receives each message.",
        image: "/images/editorial/service-detail/marketing-multichannel-campaigns.jpg",
    },
    {
        title: "Journey & Funnel Analytics",
        content: "Follow customer interactions across channels. Identify where customers leave a process and compare completion rates at each step.",
        image: "/images/editorial/service-detail/marketing-journey-funnel.jpg",
    },
    {
        title: "Next Best Offer & Personalization",
        content: "Match offers to customer needs using eligibility rules, previous interactions and purchase propensity.",
        image: "/images/editorial/service-detail/marketing-next-best-offer.jpg",
    },
    {
        title: "Customer Data Platform",
        content: "Combine transaction and behavior data in customer profiles, then use those profiles to define campaign audiences.",
        image: "/images/editorial/service-detail/marketing-customer-data-platform.jpg",
    },
    {
        title: "Digital Analytics & Web Intelligence",
        content: "Use session replays, heatmaps and form analysis to find where people struggle on your website or app.",
        image: "/images/editorial/service-detail/marketing-digital-analytics.jpg",
    },
    {
        title: "Marketing Operations",
        content: "Track campaign requests, agency assignments, content approvals and budgets from the initial brief to launch.",
        image: "/images/editorial/service-detail/marketing-operations.jpg",
    },
];
const technologyExpertise = [
    { name: "Campaign Orchestration" },
    { name: "Customer Data Platforms" },
    { name: "Real-Time Decisioning" },
    { name: "Journey Analytics" },
    { name: "DataRobot" },
    { name: "Tableau" },
    { name: "AWS" },
];
const processSteps = [
    { title: "Discovery", description: "Audit current marketing tech stack and campaign workflows" },
    { title: "Design", description: "Define audience model, offer catalogue, and channel strategy" },
    { title: "Build", description: "Implement marketing capabilities, integrate data sources, and configure rules" },
    { title: "Optimize", description: "A/B test, refine NBO models, and scale across channels" },
];
export const dynamic = "force-static";
export const revalidate = 3600;
export default function MarketingIntelligencePage({ locale = "en" }: {
    locale?: SiteLocale;
} = {}) {
    return localizeTree((<div className="detail-page">
      <ServiceDetailHero title="Marketing Intelligence" tagline="See which campaigns lead to action." description="We bring campaign data and customer interactions together so marketing teams can compare channels and refine their offers." bullets={[
            "Omnichannel campaign management",
            "Real-time Next-Best-Action decisioning",
            "Customer journey and struggle analytics",
            "Marketing operations and budget control",
        ]} image="/images/editorial/service-marketing-v2.png" imagePosition="object-center" imageAlt="Marketing analytics team working with campaign intelligence" accent="#D995AD" locale={locale}/>

      <StoryHighlight area="marketing" locale={locale} />

      <ServiceAreasEditorial areas={serviceAreas} eyebrow="Marketing capabilities" title="From audience selection to measurement" accent="var(--pink-ink)" locale={locale}/>

      <DeliveryEditorial steps={processSteps} description="From platform implementation to live campaign orchestration." accent="#D995AD" locale={locale}/>

      <RelatedStories area="marketing" locale={locale} />

      {/* Technology Expertise */}
      <section className="py-16 bg-brand-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-extrabold text-brand-dark mb-8 text-center">
            Technology Expertise
          </h2>
          <div className="flex flex-wrap justify-center gap-3">
            {technologyExpertise.map((technology) => (<div key={technology.name} className="px-5 py-3 bg-white rounded-xl border border-gray-200 shadow-xs">
                <span className="font-bold text-brand-dark">{technology.name}</span>
              </div>))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-24 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-[#07111F]"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#f472b6]/10 to-transparent"></div>
        </div>
        <div className="relative z-10 max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">
            Ready to make your marketing smarter?
          </h2>
          <p className="text-lg text-gray-400 mb-8">
            Talk to our Marketing Intelligence experts. No obligation, just clarity.
          </p>
          <Link href="/contact?service=marketing" className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-[#f472b6] to-[#818cf8] text-white font-bold rounded-lg hover:shadow-[0_0_20px_rgba(244,114,182,0.4)] hover:-translate-y-1 transition-all">
            Get in Touch
          </Link>
        </div>
      </section>
    </div>), locale);
}
