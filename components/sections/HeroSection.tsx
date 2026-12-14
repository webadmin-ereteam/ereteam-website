import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { localizedPath, type SiteLocale } from "@/lib/website/locales";
import styles from "./HeroSection.module.css";

const finance = "/services/financial-performance-intelligence";

export default function HeroSection({ locale = "en" }: { locale?: SiteLocale }) {
  const tr = locale === "tr";
  const topics = [
    [finance + "#budget-planning", tr ? "Planlama" : "Planning"],
    ["/services/data-cloud-ai", tr ? "Veri ve yapay zekâ" : "Data & AI"],
    ["/products/obserian", "Obserian"],
  ];
  return (
    <section className="relative isolate overflow-hidden bg-[#071A2A] text-white">
      <div className={styles.photo}>
        <Image src="/images/editorial/service-finance-v2.png" alt="" fill priority quality={65}
          sizes="(min-width: 1024px) 84vw, 100vw" className="object-cover" />
      </div>
      <div className={styles.shade} />
      <div className={`site-container relative grid grid-rows-[1fr_auto] ${styles.intro}`}>
        <div className="self-center py-10 sm:py-14">
          <p className="site-kicker">{tr ? "Finansal planlama ve raporlama" : "Financial planning & reporting"}</p>
          <h1 className={styles.title}>
            {tr ? "Net planlar" : "Clear plans"}<span>.</span><br />
            {tr ? "Güçlü raporlar" : "Better reports"}<span>.</span>
          </h1>
          <p className={styles.lead}>
            {tr ? "Bütçenizi, tahminlerinizi ve yönetim raporlarınızı tek bir platformda, aynı verilerle hazırlayın."
              : "Use the same data to build budgets, update forecasts and prepare management reports in one place."}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-6">
            <Link className="site-button site-button--light" href={localizedPath(finance, locale)}>
              {tr ? "Planlama çözümlerimiz" : "Planning solutions"} <ArrowRight size={17} aria-hidden />
            </Link>
            <Link className="hidden py-3 text-sm font-semibold underline underline-offset-[6px] hover:text-[#e4a675] sm:inline-block" href={localizedPath("/contact", locale)}>
              {tr ? "Ekibimizle görüşün" : "Talk to our team"}
            </Link>
          </div>
        </div>
        <nav aria-label={tr ? "Öne çıkan çözümler" : "Featured solutions"} className={styles.topics}>
          {topics.map(([path, name], i) => (
            <Link key={path} href={localizedPath(path, locale)}>
              {name}{i > 0 && <ArrowUpRight size={15} aria-hidden className="shrink-0 text-[#e4a675]" />}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
