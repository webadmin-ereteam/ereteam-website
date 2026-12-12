import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";
import { productContactPath } from "@/lib/website/contact-intent";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
type Metric = {
    value: string;
    label: string;
};
type ProductDetailHeroProps = {
    name: string;
    logo: string;
    label: string;
    title: string;
    highlight: string;
    description: string;
    metrics: Metric[];
    image: string;
    imagePosition?: string;
    accent: string;
    externalHref: string;
    primaryCta: string;
};
export default function ProductDetailHero({ name, logo, label, title, highlight, description, metrics, image, imagePosition = "object-center", accent, externalHref, primaryCta, locale = "en" }: ProductDetailHeroProps & {
    locale?: SiteLocale;
}) {
    return localizeTree((<section className="detail-hero detail-hero--product relative min-h-[560px] overflow-hidden bg-[#071A2A] text-white lg:min-h-[740px]">
      <Image src={image} alt="" fill priority sizes="100vw" className={`object-cover ${imagePosition}`}/>
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,26,42,.98)_0%,rgba(7,26,42,.9)_52%,rgba(7,26,42,.32)_80%,rgba(7,26,42,.15)_100%)]"/>
      <div className="absolute inset-0 bg-gradient-to-t from-[#071A2A] via-[#071A2A]/65 to-[#071A2A]/85 xl:via-transparent"/>

      <div className="site-container relative flex min-h-[560px] flex-col pb-8 pt-28 lg:min-h-[740px] lg:pb-10 lg:pt-32">
        <div className="flex items-center justify-between gap-6">
          <Link href="/products" className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.12em] text-white/75 transition-colors hover:text-white">
            <ArrowLeft size={14}/> Products
          </Link>
          <span className="hidden font-mono text-[10px] uppercase tracking-[.18em] text-white/85 sm:block">Purpose-built by Ereteam</span>
        </div>

        <div className="my-auto max-w-4xl py-8 sm:py-12">
          <div className="relative h-12 w-52 sm:h-14 sm:w-60">
            <Image src={logo} alt={name} fill sizes="240px" className="object-contain object-left brightness-0 invert"/>
          </div>
          <p className="detail-eyebrow mt-6 sm:mt-10" style={{ color: accent }}>{label}</p>
          <h1 className="site-page-title mt-5 max-w-4xl text-white">
            {title} <span style={{ color: accent }}>{highlight}</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 sm:mt-7 sm:leading-8 text-white/72 sm:text-xl">{description}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href={productContactPath(name)} className="site-button" style={{ backgroundColor: accent, borderColor: accent, color: "#071A2A" }}>{primaryCta}</Link>
            <a href={externalHref} target="_blank" rel="noopener noreferrer" className="site-button site-button--ghost">Visit website <ArrowUpRight size={15}/></a>
          </div>
        </div>

        <div className="grid grid-cols-2 border-t border-white/22 lg:grid-cols-4">
          {metrics.map((metric) => (<div key={metric.label} className="border-b border-white/15 py-4 pr-5 even:pl-4 sm:border-r sm:px-5 sm:first:pl-0 lg:border-b-0 lg:py-5">
              <strong className="block text-2xl font-semibold sm:text-3xl" style={{ color: accent }}>{metric.value}</strong>
              <span className="mt-1 block text-[10px] uppercase leading-4 tracking-[.12em] text-white/75">{metric.label}</span>
            </div>))}
        </div>
      </div>
    </section>), locale);
}
