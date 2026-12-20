import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";
export const dynamic = "force-static";
export const revalidate = 3600;
import { Metadata } from "next";
import Link from "next/link";
import { getPartnersBoard, SanityTeamMember } from "@/lib/sanity/queries";
import { urlFor } from "@/lib/sanity/client";
import Image from "next/image";
import { createPageMetadata } from "@/lib/seo";
import JsonLd from "@/components/seo/JsonLd";
import { absoluteUrl, breadcrumbSchema, SITE_URL } from "@/lib/seo";
import { Building2 } from "lucide-react";
import EditorialOverviewHero from "@/components/sections/EditorialOverviewHero";
export const metadata: Metadata = createPageMetadata({
    title: "Company – About Ereteam",
    description: "Learn about Ereteam: our story, mission, approach, and partners. 25 years of enterprise data & analytics expertise.",
    path: "/about/company",
    image: "/images/ai/about_bg.png",
    keywords: ["Ereteam company", "enterprise analytics consultancy", "data consulting USA", "data consulting Türkiye"],
});
const stats = [
    { value: "2001", label: "Founded" },
    { value: "25+", label: "Years of expertise" },
    { value: "80+", label: "Data professionals" },
    { value: "100+", label: "Enterprise clients" },
    { value: "17", label: "Countries served" },
    { value: "3", label: "Proprietary products" },
];
const pillars = [
    {
        title: "Deep Specialization",
        description: "We focus exclusively on data and analytics — no infrastructure projects, no ERP implementations, no digital marketing. This singular focus means every engagement benefits from 25 years of accumulated patterns, accelerators, and hard-won lessons from the most complex data environments in the world.",
    },
    {
        title: "Business First, Technology Second",
        description: "We start every engagement by understanding the business problem, not by recommending a technology. Our vendor-agnostic approach means we select the right tool for your needs, and our hands-on experience across 7+ platforms helps us put those choices into practice.",
    },
    {
        title: "Outcomes Over Outputs",
        description: "We measure our success by your business outcomes — budget cycles shortened, revenues grown, costs reduced, risks mitigated. We stay engaged beyond implementation to ensure adoption, deliver training, and evolve solutions as your business evolves.",
    },
];
const LinkedInIcon = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
  </svg>);
export default async function CompanyPage({ locale = "en" }: {
    locale?: SiteLocale;
} = {}) {
    const partnersBoard = await getPartnersBoard(locale);
    return localizeTree((<>
      <JsonLd locale={locale} data={[{
                "@context": "https://schema.org",
                "@type": "AboutPage",
                "@id": `${absoluteUrl("/about/company")}#about`,
                name: "About Ereteam",
                url: absoluteUrl("/about/company"),
                about: { "@id": `${SITE_URL}/#organization` },
            }, breadcrumbSchema([{ name: "Home", path: "/" }, { name: "About", path: "/about" }, { name: "Company", path: "/about/company" }])]}/>
      <EditorialOverviewHero eyebrow="Our company" title="Built around data. Built for impact." description="Since 2001, Ereteam has been at the forefront of enterprise data and analytics. We are specialists who believe that data, properly harnessed, has the power to transform organizations." railLabel="One specialist focus" railText="Enterprise data systems that improve real decisions—not technology implemented for its own sake." icon={Building2} backHref="/about" backLabel="About Ereteam" locale={locale}/>

      {/* 25th Anniversary Banner */}
      <section className="bg-brand-magenta/10 border-y border-brand-magenta/30 py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-flex items-center gap-2 text-brand-magenta font-semibold text-sm">
            Celebrating 25 Years of Excellence — Est. 2001
          </span>
        </div>
      </section>

      {/* Who We Are */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <p className="text-sm font-medium text-brand-magenta uppercase tracking-widest mb-3">
                Who We Are
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-brand-dark mb-6">
                A Specialist Firm, Not a Generalist
              </h2>
              <p className="text-text-body leading-relaxed mb-4">
                Ereteam was founded in 2001 with one mission: to help enterprises get
                more value from their data. Unlike large system integrators who offer
                data analytics alongside dozens of other services, we focus exclusively
                on the data and analytics space.
              </p>
              <p className="text-text-body leading-relaxed mb-4">
                This singular focus means our consultants develop extraordinary depth.
                When a client faces a complex data challenge, they get the most
                experienced specialist available — not a generalist who&apos;s just
                completed an introductory course.
              </p>
              <p className="text-text-body leading-relaxed">
                Headquartered in the United States with delivery operations in Türkiye,
                we combine world-class consulting standards with a deep talent pool and
                cost-effective delivery model that consistently delivers exceptional ROI
                for our clients.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {stats.map((stat) => (<div key={stat.label} className={`rounded-2xl p-6 text-center border ${stat.label === "Founded"
                ? "bg-brand-magenta/10 border-brand-magenta/30"
                : "bg-brand-light border-gray-200"}`}>
                  <div className={`text-3xl font-extrabold mb-1 ${stat.label === "Founded" ? "text-brand-magenta" : "text-brand-primary"}`}>
                    {stat.value}
                  </div>
                  <div className="text-xs text-text-muted font-medium">{stat.label}</div>
                </div>))}
            </div>
          </div>
        </div>
      </section>

      {/* Approach Pillars */}
      <section className="py-20 bg-brand-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-sm font-medium text-brand-magenta uppercase tracking-widest mb-2">
              Our Approach
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-brand-dark">
              How We Work
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {pillars.map((pillar) => (<div key={pillar.title} className="bg-white p-8 border border-[#071A2A]/15">
                <div className="mb-5 h-1 w-10 bg-brand-primary/55"/>
                <h3 className="text-lg font-bold text-brand-dark mb-3">
                  {pillar.title}
                </h3>
                <p className="text-sm text-text-body leading-relaxed">
                  {pillar.description}
                </p>
              </div>))}
          </div>
        </div>
      </section>

      {/* Partners Board */}
      <section id="partners-board" className="border-y border-[#071A2A]/15 bg-[#f9f7f2] py-20 lg:py-28">
        <div className="site-container">
          <header className="mb-12 grid gap-6 border-b border-[#071A2A]/15 pb-10 lg:grid-cols-[1fr_1fr] lg:items-end">
            <div><p className="site-kicker">Ownership</p><h2 className="site-display mt-5 text-4xl text-brand-dark sm:text-5xl">Partners Board</h2></div>
            <p className="max-w-xl text-base leading-8 text-text-muted lg:justify-self-end">The partners shaping Ereteam&apos;s long-term direction, client commitment, and specialist culture.</p>
          </header>
          {partnersBoard.length === 0 ? <p className="py-10 text-text-muted">Partners Board information coming soon.</p> : <div className="grid grid-cols-2 border-l border-t border-[#071A2A]/15 lg:grid-cols-3">
            {partnersBoard.map((person: SanityTeamMember) => <article key={person._id} className="group flex min-w-0 flex-col border-b border-r border-[#071A2A]/15 bg-[#f3f0e8] p-4 transition-colors duration-300 hover:bg-white sm:p-6 lg:p-8">
              {person.imagePartners || person.image ? <div className="aspect-square overflow-hidden bg-white"><Image src={urlFor(person.imagePartners || person.image).width(720).height(720).fit('crop').url()} alt={person.name} width={720} height={720} sizes="(min-width: 1024px) 30vw, 50vw" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.025]" /></div> : <div className="flex aspect-square items-center justify-center bg-[#071A2A]/5 text-4xl font-semibold text-brand-dark">{person.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div>}
              <div className="flex flex-1 flex-col items-start gap-4 pt-5 sm:min-h-28 sm:flex-row sm:justify-between lg:pt-7">
                <div className="min-w-0"><h3 className="text-base font-semibold leading-snug tracking-tight text-brand-dark sm:text-xl lg:text-2xl">{person.name}</h3>{person.title && <p className="mt-2 max-w-[25ch] text-xs leading-6 text-[#80502e] sm:text-sm">{person.title}</p>}</div>
                {person.linkedIn && <a href={person.linkedIn} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#071A2A]/20 text-brand-dark transition-colors hover:border-brand-dark hover:bg-brand-dark hover:text-white" aria-label={locale === "tr" ? `${person.name} LinkedIn profili` : `${person.name} LinkedIn profile`}><LinkedInIcon /></a>}
              </div>
            </article>)}
          </div>}
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-24 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-[#07111F]"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-brand-primary/10 to-transparent"></div>
        </div>
        <div className="relative z-10 max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">
            Want to work with us?
          </h2>
          <p className="text-lg text-gray-400 mb-8">
            Whether you&apos;re a potential client or looking to join the team.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/contact" className="site-button site-button--light">
              Get in Touch
            </Link>
            <Link href="/about/careers" className="site-button site-button--ghost">
              View Careers
            </Link>
          </div>
        </div>
      </section>
    </>), locale);
}
