import Link from "next/link";
import guides from "@/content/website/buyer-guides.json";
import { localizedPath, type SiteLocale } from "@/lib/website/locales";

export default function BuyerGuide({ topic, locale = "en" }: { topic: keyof typeof guides; locale?: SiteLocale }) {
  const guide = guides[topic][locale];
  const tr = locale === "tr";
  return <section id={guide.id} aria-labelledby={`${guide.id}-title`} className="scroll-mt-28 border-y border-brand-dark/15 bg-[#f9f7f2] py-16 lg:py-24">
    <div className="site-container">
      <p className="site-kicker">{guide.eyebrow}</p>
      <h2 id={`${guide.id}-title`} className="site-display mt-5 max-w-4xl text-3xl text-brand-dark sm:text-4xl">{guide.title}</h2>
      <p className="mt-6 max-w-3xl text-base leading-8 text-text-body">{guide.intro}</p>
      <div className="mt-10 grid border-l border-t border-brand-dark/15 md:grid-cols-3">
        {guide.checks.map((check, index) => <article key={check.label} className="border-b border-r border-brand-dark/15 bg-white p-6 lg:p-8">
          <p className="font-mono text-xs text-[#8A4D25]">{String(index + 1).padStart(2, "0")}</p>
          <h3 className="mt-4 text-xl font-semibold leading-7 text-brand-dark">{check.label}</h3>
          <p className="mt-4 text-sm leading-7 text-text-body">{check.detail}</p>
        </article>)}
      </div>
      <div className="mt-12 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        <div>
          <h3 className="text-2xl font-semibold text-brand-dark">{tr ? "Değerlendirme öncesi sorular" : "Questions before an evaluation"}</h3>
          <div className="mt-5">{guide.questions.map((faq) => <details key={faq.question} className="border-b border-brand-dark/15 py-5">
            <summary className="cursor-pointer text-base font-semibold leading-7 text-brand-dark">{faq.question}</summary>
            <p className="mt-4 text-sm leading-7 text-text-body">{faq.answer}</p>
          </details>)}</div>
        </div>
        <aside className="border-t border-brand-dark/15 pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0" aria-label={tr ? "İlgili kaynaklar" : "Related resources"}>
          <h3 className="text-xl font-semibold text-brand-dark">{tr ? "Bir sonraki adım" : "Take the next step"}</h3>
          <ul className="mt-5 space-y-4">{guide.links.map((link) => <li key={link.href}><Link href={localizedPath(link.href, locale)} className="text-sm leading-7 text-brand-dark underline underline-offset-4">{link.label}</Link></li>)}</ul>
          <h3 className="mt-8 text-sm font-semibold text-brand-dark">{tr ? "Ürün bilgileri ve kaynaklar" : "Product information and sources"}</h3>
          <ul className="mt-3 space-y-3">{guide.sources.map((source) => <li key={source.href}><a href={source.href} target="_blank" rel="noopener noreferrer" className="text-xs leading-6 text-[#8A4D25] underline underline-offset-4">{source.label}</a></li>)}</ul>
        </aside>
      </div>
    </div>
  </section>;
}
