import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";

import Link from "next/link";
import FinancePlanningDetails from "@/components/website/FinancePlanningDetails";
import BuyerGuide from "@/components/website/BuyerGuide";
import StoryHighlight, { RelatedStories } from "@/components/website/StoryHighlight";
import ServiceDetailHero from "@/components/detail/ServiceDetailHero";
import { DeliveryEditorial, ServiceAreasEditorial } from "@/components/detail/ServiceEditorialSections";
const serviceAreas = [
    {
        title: "Integrated Financial Planning",
        content: "Build budgets, forecasts and cash flow plans in a shared model. Finance teams can update assumptions and compare versions without merging separate spreadsheets.",
        image: "/images/editorial/service-detail/finance-integrated-planning.jpg",
    },
    {
        title: "Scenario Modelling & What-If Analysis",
        content: "Compare how changes in prices, sales volumes, exchange rates or staffing affect profit, the balance sheet and cash flow.",
        image: "/images/editorial/service-detail/finance-scenario-modelling.jpg",
    },
    {
        title: "Long-Term Business Forecasting",
        content: "Combine economic assumptions with operating plans to compare investment and financing needs over several years.",
        image: "/images/editorial/service-detail/finance-long-term-forecasting.jpg",
    },
    {
        title: "AI-Powered Planning & Consolidation",
        content: "Bring group companies’ accounts together, eliminate intercompany transactions and translate currencies. Use variance analysis to investigate unexpected changes.",
        image: "/images/editorial/service-detail/finance-ai-consolidation.jpg",
    },
    {
        title: "Sales & HR Planning",
        content: "Link sales targets, commissions and staffing costs to the financial plan so teams can see how hiring and sales decisions affect the budget.",
        image: "/images/editorial/service-detail/finance-sales-hr-planning.jpg",
    },
];
const techPartners = [
    { name: "IBM Planning Analytics" },
    { name: "IBM Cognos Controller" },
    { name: "IBM Cognos Analytics" },
    { name: "Apparo Fast Edit" },
    { name: "Power BI" },
    { name: "Tableau" },
];
const processSteps = [
    { title: "Discovery", description: "Map current planning processes, data sources, and pain points" },
    { title: "Design", description: "Define model architecture, driver logic, and integration blueprint" },
    { title: "Build", description: "Develop TM1/PA models, consolidation rules, and reporting layer" },
    { title: "Test", description: "UAT with finance team — validate against actuals and prior periods" },
    { title: "Deploy", description: "Cutover, training, and hypercare for first full planning cycle" },
    { title: "Optimize", description: "Post-cycle review, model enhancements, and ongoing support" },
];
export const dynamic = "force-static";
export const revalidate = 3600;
export default function FinancialPerformancePage({ locale = "en" }: {
    locale?: SiteLocale;
} = {}) {
    return localizeTree((<div className="detail-page">
      <ServiceDetailHero title="IBM Planning Analytics & Budget Planning" tagline="Plan budgets and forecasts together." description="We provide budget planning consulting in Turkey and the United States. We build models in IBM Planning Analytics (TM1) for budgeting, rolling forecasts, workforce planning and consolidation." bullets={[
            "Driver-based planning in real time",
            "Multi-entity financial consolidation",
            "Scenario modelling for leadership",
            "Integrated sales, HR and operational plans",
        ]} image="/images/editorial/service-detail/finance-scenario-modelling.jpg" imageAlt="" accent="#D69A6E" locale={locale}/>

      <nav aria-label={locale === "tr" ? "Finansal planlama alanları" : "Financial planning areas"} className="border-b border-brand-dark/15 bg-[#f3f0e8]"><div className="site-container flex flex-wrap gap-x-8 gap-y-4 py-6 text-sm font-semibold text-brand-dark"><a href="#ibm-planning-analytics" className="underline underline-offset-4">IBM Planning Analytics &amp; TM1</a><a href="#budget-planning" className="underline underline-offset-4">Budget planning</a><a href={`https://www.ibm.com/partnerplus/directory/company/${locale === "tr" ? "10080" : "9601"}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Ereteam in IBM’s partner directory</a></div></nav>
      <StoryHighlight area="finance" locale={locale} />

      {/* Why IBM Planning Analytics Spotlight */}
      <section className="py-16 bg-brand-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid border-y border-[#071a2a]/16 py-8 lg:grid-cols-[.38fr_1.62fr] lg:gap-12 lg:py-10">
            <div>
              <p className="text-xs font-semibold text-[color:var(--emerald-ink)] uppercase tracking-widest">Platform Spotlight</p>
              <span className="mt-5 hidden h-px w-20 bg-[#10b981] lg:block"/>
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-brand-dark">Why IBM Planning Analytics?</h2>
              <div className="mt-7 grid gap-6 lg:grid-cols-2 lg:gap-10">
                <p className="text-text-body leading-relaxed">
                  {locale === "tr"
                    ? "IBM Planning Analytics, TM1 motoru üzerinde çalışır. Aynı modelde farklı şirketleri, para birimlerini ve bütçe senaryolarını karşılaştırabilirsiniz."
                    : "IBM Planning Analytics runs on the TM1 engine. Teams can compare different entities, currencies and budget scenarios in the same model."}
                </p>
                <p className="text-text-body leading-relaxed">
                  {locale === "tr"
                    ? "Ereteam modeli kurumunuzun hesap planına, raporlama hiyerarşisine ve bütçe varsayımlarına göre yapılandırır."
                    : "Ereteam configures the model around your chart of accounts, reporting hierarchy and budgeting assumptions."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <ServiceAreasEditorial areas={serviceAreas} eyebrow="Finance capabilities" title="What goes into a financial plan?" accent="var(--copper-ink)" locale={locale}/>

      <FinancePlanningDetails locale={locale} />

      <BuyerGuide topic="finance" locale={locale} />

      <DeliveryEditorial steps={processSteps} description="A structured engagement that covers every phase from scoping to go-live." accent="#D69A6E" locale={locale}/>

      <RelatedStories area="finance" locale={locale} />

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
          <div className="absolute inset-0 bg-gradient-to-t from-[#10b981]/10 to-transparent"></div>
        </div>
        <div className="relative z-10 max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">
            Ready to transform your finance function?
          </h2>
          <p className="text-lg text-gray-400 mb-8">
            Talk to our Financial Performance experts. No obligation, just clarity.
          </p>
          <Link href="/contact?service=finance" className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-[#10b981] to-[#047857] text-white font-bold rounded-lg hover:shadow-[0_0_20px_rgba(16,185,129,0.4)] hover:-translate-y-1 transition-all">
            Get in Touch
          </Link>
        </div>
      </section>
    </div>), locale);
}
