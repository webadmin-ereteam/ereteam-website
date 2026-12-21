import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";

import Link from "next/link";
import StoryHighlight, { RelatedStories } from "@/components/website/StoryHighlight";
import ServiceDetailHero from "@/components/detail/ServiceDetailHero";
import { DeliveryEditorial, ServiceAreasEditorial } from "@/components/detail/ServiceEditorialSections";
const serviceAreas = [
    {
        title: "AI-Powered BI & DataOps",
        content: "Automate data updates and monitor freshness. Give business teams access to shared definitions and dashboards so they can run their own analyses.",
        image: "/images/editorial/service-detail/data-bi-dataops.jpg",
    },
    {
        title: "Data Governance & Quality",
        content: "Identify who owns each data set, track where it comes from and define checks for missing or inconsistent values.",
        image: "/images/editorial/service-detail/data-governance-quality.jpg",
        link: { href: "/products/obserian", label: "Data quality and data observability with Obserian" },
    },
    {
        title: "Predictive AI & Generative AI",
        content: "Connect predictions to business workflows or build an internal assistant that helps staff find information in company documents.",
        image: "/images/editorial/service-detail/data-predictive-genai.jpg",
    },
    {
        title: "Data Engineering & Enrichment",
        content: "Combine internal and external sources in data pipelines. Prepare the resulting data for reporting and machine learning.",
        image: "/images/editorial/service-detail/data-engineering-enrichment.jpg",
    },
    {
        title: "Cloud & Digital Transformation",
        content: "Assess existing systems, plan the migration and check data consistency, performance and cost on the target platform.",
        image: "/images/editorial/service-detail/data-cloud-transformation.jpg",
    },
];
const techPartners = [
    { name: "IBM" },
    { name: "AWS" },
    { name: "Databricks" },
    { name: "Alteryx" },
    { name: "Tableau" },
    { name: "DataRobot" },
    { name: "Snowflake" },
    { name: "Python / dbt" },
];
const processSteps = [
    { title: "Discovery", description: "Assess current data estate, define business value targets" },
    { title: "Design", description: "Architect the target platform, governance model, and roadmap" },
    { title: "Build", description: "Deliver pipelines, models, and dashboards in sprints" },
    { title: "Optimize", description: "Monitor, iterate, and scale with ongoing DataOps support" },
];
export const dynamic = "force-static";
export const revalidate = 3600;
export default function DataCloudAIPage({ locale = "en" }: {
    locale?: SiteLocale;
} = {}) {
    return localizeTree((<div className="detail-page">
      <ServiceDetailHero title="Data, Cloud & AI" tagline="From source data to business decisions." description="We connect data sources, build reporting platforms and integrate AI models into day-to-day workflows." bullets={[
            "AI-powered BI and self-service analytics",
            "Predictive and generative AI in production",
            "Cloud migration across AWS, Azure and GCP",
            "Data governance, quality and lineage",
        ]} image="/images/editorial/service-data-ai-v2.png" imageAlt="Enterprise data and AI specialists reviewing analytics" accent="#68B8D8" locale={locale}/>

      <StoryHighlight area="data-ai" locale={locale} />

      <ServiceAreasEditorial areas={serviceAreas} eyebrow="Data capabilities" title="How teams put data to work" accent="var(--sky-ink)" locale={locale}/>

      <DeliveryEditorial steps={processSteps} description="A proven engagement model from data audit to scaled production." accent="#68B8D8" locale={locale}/>

      <RelatedStories area="data-ai" locale={locale} />

      {/* Technology Partners */}
      <section className="py-16 bg-brand-light border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl font-bold text-gray-500 mb-8 text-center uppercase tracking-wider">
            Technology Partners
          </h2>
          <div className="flex flex-wrap justify-center gap-4">
            {techPartners.map((partner) => (<div key={partner.name} className="px-6 py-3 bg-white rounded-xl border border-gray-200 hover:border-gray-300 transition-colors shadow-xs">
                <span className="font-bold text-brand-dark">{partner.name}</span>
              </div>))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-24 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-[#0B0F19]"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A6FA8]/10 to-transparent"></div>
        </div>
        <div className="relative z-10 max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">
            Ready to modernize your data stack?
          </h2>
          <p className="text-lg text-gray-400 mb-8">
            Talk to our Data, Cloud &amp; AI experts. No obligation, just clarity.
          </p>
          <Link href="/contact?service=data" className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-[#1A6FA8] to-[#38bdf8] text-white font-bold rounded-lg hover:shadow-[0_0_20px_rgba(56,189,248,0.4)] hover:-translate-y-1 transition-all">
            Get in Touch
          </Link>
        </div>
      </section>
    </div>), locale);
}
