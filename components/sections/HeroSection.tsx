import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { productContactPath } from "@/lib/website/contact-intent";
import { localizedPath, type SiteLocale } from "@/lib/website/locales";
import styles from "./HeroSection.module.css";

const finance = "/services/financial-performance-intelligence";

export default function HeroSection({ locale = "en" }: { locale?: SiteLocale }) {
  const tr = locale === "tr";
  const panels = [
    {
      id: "planning",
      label: tr ? "Finansal planlama ve raporlama" : "Financial planning & reporting",
      title: tr ? ["Net planlar", "Güçlü raporlar"] : ["Clear plans", "Better reports"],
      description: tr
        ? "Bütçenizi, tahminlerinizi ve yönetim raporlarınızı tek bir platformda, aynı verilerle hazırlayın."
        : "Use the same data to build budgets, update forecasts and prepare management reports in one place.",
      href: finance,
      action: tr ? "Planlama çözümlerimiz" : "Planning solutions",
      secondary: tr ? "Ekibimizle görüşün" : "Talk to our team",
      secondaryHref: "/contact",
    },
    {
      id: "obserian",
      label: "Obserian",
      title: tr ? ["Sorunu bulun", "Etkisini görün"] : ["Spot issues", "Trace the impact"],
      description: tr
        ? "Obserian ile veri kalitesini izleyin. Kaynaktaki bir değişikliğin hangi raporları etkileyebileceğini görün."
        : "Monitor data quality with Obserian. Trace changes at the source to the reports they may affect.",
      href: "/products/obserian",
      action: tr ? "Obserian’ı inceleyin" : "Explore Obserian",
      secondary: tr ? "Demo isteyin" : "Request a demo",
      secondaryHref: productContactPath("Obserian"),
    },
  ] as const;

  return (
    <section className={`text-white ${styles.hero}`} aria-label={tr ? "Öne çıkan çözümler" : "Featured solutions"}>
      {panels.map(panel => {
        const planning = panel.id === "planning";
        const Heading = planning ? "h1" : "h2";
        return (
          <div key={panel.id} className={`${styles.panel} ${styles[panel.id]}`} data-focus={panel.id}>
            {planning && (
              <Image src="/images/editorial/service-finance-v2.png" alt="" fill priority quality={65}
                sizes="(min-width: 900px) 50vw, 100vw" className="object-cover" />
            )}
            <div className={styles.content}>
              <div className={styles.label}>
                {planning ? <p className="site-kicker">{panel.label}</p> :
                  <Image src="/logos/products/obserian.svg" alt={panel.label} width={158} height={38}
                    loading="eager" className="h-auto w-32 brightness-0 invert sm:w-40" unoptimized />}
              </div>
              <Heading className={styles.title}>
                {panel.title[0]}<span>.</span><br />
                {panel.title[1]}<span>.</span>
              </Heading>
              <p className={styles.lead}>{panel.description}</p>
              <div className={styles.actions}>
                <Link className="site-button site-button--light" href={localizedPath(panel.href, locale)}>
                  {panel.action} <ArrowRight size={16} aria-hidden />
                </Link>
                <Link className={styles.secondary} href={localizedPath(panel.secondaryHref, locale)}>
                  {planning ? <>
                    <span className="hidden min-[470px]:inline">{panel.secondary}</span>
                    <span className="min-[470px]:hidden">{tr ? "İletişim" : "Contact"}</span>
                  </> : panel.secondary} <ArrowUpRight size={15} aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
