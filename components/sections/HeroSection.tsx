"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useVisibleMotion } from "@/hooks/useVisibleMotion";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { productContactPath } from "@/lib/website/contact-intent";
import { localizedPath, type SiteLocale } from "@/lib/website/locales";
import styles from "./HeroSection.module.css";

const finance = "/services/financial-performance-intelligence";

export default function HeroSection({ locale, planningHighlight, obserianHighlight }: {
  locale: SiteLocale;
  planningHighlight: ReactNode;
  obserianHighlight: ReactNode;
}) {
  const { ref, active: inView } = useVisibleMotion<HTMLDivElement>();
  const [current, setCurrent] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [hovered, setHovered] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const tr = locale === "tr";
  const panels = [
    {
      id: "planning",
      name: tr ? "Planlama" : "Planning",
      photo: "/images/editorial/service-finance-v2.png",
      highlight: planningHighlight,
      label: tr ? "Finansal planlama ve raporlama" : "Financial planning & reporting",
      title: tr ? ["Net planlar", "Güçlü raporlar"] : ["Clear plans", "Better reports"],
      description: tr
        ? "Bütçenizi, tahminlerinizi ve yönetim raporlarınızı tek bir platformda, aynı verilerle hazırlayın."
        : "Use the same data to build budgets, update forecasts and prepare management reports in one place.",
      href: finance,
      action: tr ? "Planlama çözümlerimiz" : "Planning solutions",
      secondary: tr ? "Ekibimizle görüşün" : "Talk to our team",
      secondaryHref: "/contact?service=finance",
    },
    {
      id: "obserian",
      name: "Obserian",
      photo: "/images/editorial/product-obserian-v2.png",
      highlight: obserianHighlight,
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

  const count = panels.length;
  const playing = autoPlay && inView && !hovered;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setCurrent(i => (i + 1) % count), 7500);
    return () => window.clearInterval(timer);
  }, [count, playing]);

  function select(index: number) {
    setAutoPlay(false);
    setCurrent((index + count) % count);
  }

  return (
    <section data-home-banners className={styles.hero} aria-roledescription={tr ? "slayt gösterisi" : "carousel"}
      aria-label={tr ? "Öne çıkan çözümler" : "Featured solutions"}
      onFocusCapture={event => {
        if (event.target.matches("a, button:focus-visible")) setAutoPlay(false);
      }}
      onTouchStart={event => {
        const point = event.touches[0];
        touch.current = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchCancel={() => { touch.current = null; }}
      onTouchEnd={event => {
        if (!touch.current) return;
        const point = event.changedTouches[0];
        const dx = point.clientX - touch.current.x;
        const dy = point.clientY - touch.current.y;
        touch.current = null;
        if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) select(current + (dx < 0 ? 1 : -1));
      }}>
      <div ref={ref} className={`text-white ${styles.stage}`}>
        {panels.map((panel, index) => {
          const planning = panel.id === "planning";
          const active = index === current;
          const Heading = active ? "h1" : "h2";
          return (
            <div key={panel.id} className={`${styles.panel} ${styles[panel.id]}`} data-focus={panel.id}
              role="group" aria-label={panel.name} aria-hidden={!active} inert={!active}>
              <div className={styles.photo}>
                <Image src={panel.photo} alt="" fill priority={planning} quality={65}
                  sizes="100vw" className="object-cover" />
              </div>
              <div className={`site-container ${styles.content}`}>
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
                <div className={styles.actions} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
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
        <div className={`site-container ${styles.controls}`}
          onKeyDown={event => {
            if (event.key === "ArrowRight") select(current + 1);
            if (event.key === "ArrowLeft") select(current - 1);
          }}>
          {panels.map((panel, index) => (
            <button type="button" key={panel.id} className={`${styles.choice} ${styles[panel.id]}`}
              aria-current={current === index} onClick={() => select(index)}>
              <span aria-hidden>0{index + 1}</span>{panel.name}
            </button>
          ))}
          <div className={styles.buttons}>
            <button type="button" className={styles.play} onClick={() => setAutoPlay(value => !value)}
              aria-label={autoPlay ? (tr ? "Otomatik geçişi durdur" : "Pause slideshow") : (tr ? "Otomatik geçişi başlat" : "Play slideshow")}>
              {autoPlay ? <Pause size={17} aria-hidden /> : <Play size={17} aria-hidden />}
            </button>
            <button type="button" onClick={() => select(current - 1)} aria-label={tr ? "Önceki slayt" : "Previous slide"}>
              <ChevronLeft aria-hidden />
            </button>
            <button type="button" onClick={() => select(current + 1)} aria-label={tr ? "Sonraki slayt" : "Next slide"}>
              <ChevronRight aria-hidden />
            </button>
          </div>
        </div>
        <span className="sr-only" aria-live={playing ? "off" : "polite"} aria-atomic="true">
          {panels[current].name}. {panels[current].title.join(". ")}.
        </span>
      </div>
      <div className={styles.highlights} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
        {panels.map((panel, index) => (
          <div key={panel.id} data-highlight={panel.id} inert={index !== current} aria-hidden={index !== current}>
            {panel.highlight}
          </div>
        ))}
      </div>
    </section>
  );
}
