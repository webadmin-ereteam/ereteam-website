import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";
import Link from "next/link";
import Image from "next/image";
type ServiceArea = {
    title: string;
    content: string;
    image: string;
    link?: { href: string; label: string };
};
type ProcessStep = {
    title: string;
    description: string;
};
type ServiceAreasEditorialProps = {
    areas: ServiceArea[];
    eyebrow: string;
    title: string;
    accent: string;
};
type DeliveryEditorialProps = {
    steps: ProcessStep[];
    description: string;
    accent: string;
};
export function ServiceAreasEditorial({ areas, eyebrow, title, accent, locale = "en" }: ServiceAreasEditorialProps & {
    locale?: SiteLocale;
}) {
    return localizeTree((<section className="overflow-hidden bg-white py-20 sm:py-24">
      <div className="site-container">
        <header className="grid gap-5 border-b border-[#071a2a]/15 pb-10 lg:grid-cols-[.55fr_1.45fr] lg:gap-16 lg:pb-14">
          <p className="detail-eyebrow" style={{ color: accent }}>
            {eyebrow}
          </p>
          <div>
            <h2 className="max-w-3xl text-3xl font-semibold tracking-[-0.035em] text-brand-dark sm:text-4xl lg:text-5xl">
              {title}
            </h2>
          </div>
        </header>
        <div className="grid gap-x-10 md:grid-cols-2">
          {areas.map((area, index) => (
            <article key={area.title} className={`border-b border-brand-dark/15 py-7 sm:py-10 ${index === 0 ? "grid items-center gap-6 md:col-span-2 md:grid-cols-2 md:gap-10" : ""}`}>
              {index === 0 && <div className="relative aspect-[2/1] overflow-hidden">
                <Image src={area.image} alt="" fill sizes="(max-width: 767px) 100vw, 45vw" className="object-cover" />
              </div>}
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm" style={{color: accent}}>{String(index + 1).padStart(2, "0")}</span>
                  <h3 className="font-semibold text-brand-dark">{area.title}</h3>
                </div>
                <p className="mt-4 max-w-2xl leading-7 text-text-body">{area.content}</p>
                {area.link && <Link href={area.link.href} className="mt-4 inline-block text-sm font-semibold underline underline-offset-4">{area.link.label}</Link>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>), locale);
}
export function DeliveryEditorial({ steps, description, accent, locale = "en" }: DeliveryEditorialProps & {
    locale?: SiteLocale;
}) {
    return localizeTree((<section className="detail-section--dark bg-[#071A2A] py-20 text-white sm:py-24">
      <div className="site-container grid gap-12 lg:grid-cols-[.72fr_1.28fr] lg:gap-20">
        <header className="lg:sticky lg:top-32 lg:self-start">
          <p className="detail-eyebrow" style={{ color: accent }}>
            Delivery model
          </p>
          <h2 className="mt-5 max-w-md text-3xl font-semibold tracking-[-0.035em] sm:text-4xl lg:text-5xl">
            How We Deliver
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-white/62 sm:text-lg">
            {description}
          </p>
        </header>

        <div className="border-t border-white/20">
          {steps.map((step) => (<article key={step.title} className="grid gap-3 border-b border-white/20 py-7 sm:grid-cols-[minmax(150px,.55fr)_1fr] sm:gap-8 sm:py-9">
              <div className="flex items-center gap-3 self-start">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: accent }}/>
                <h3 className="text-lg font-semibold text-white sm:text-xl">{step.title}</h3>
              </div>
              <p className="text-base leading-7 text-white/64">{step.description}</p>
            </article>))}
        </div>
      </div>
    </section>), locale);
}
