import Link from "next/link";
import { ArrowUpRight, ChartColumn, Database, ReceiptText } from "lucide-react";
import { localizedPath, type SiteLocale } from "@/lib/website/locales";
import styles from "./ObserianFlow.module.css";
import story from "./StoryHighlight.module.css";

const icons = [ReceiptText, Database, ChartColumn];

export function ObserianFlow({ locale }: { locale: SiteLocale }) {
  const nodes = locale === "tr" ? ["Siparişler", "Veri ambarı", "Satış raporu"] : ["Orders", "Data warehouse", "Sales report"];
  return (
    <ol className={styles.flow}>
      {nodes.map((node, index) => {
        const Icon = icons[index];
        return (
          <li key={node}>
            <div><Icon size={26} strokeWidth={1.7} aria-hidden />{index === 0 && <b aria-hidden>!</b>}</div>
            {node}
          </li>
        );
      })}
    </ol>
  );
}

export function ObserianHighlight({ locale }: { locale: SiteLocale }) {
  const tr = locale === "tr";
  return (
    <aside className={styles.example}>
      <Link href={localizedPath("/products/obserian#example-data-flow", locale)} className={`site-container ${story.strip}`}>
        <div>
          <div className="site-kicker">{tr ? "Örnek veri akışı" : "Example data flow"}</div>
          <div className="mt-2 max-w-md text-balance text-2xl font-semibold leading-tight tracking-tight lg:text-[1.7rem]">
            {tr ? "Eksik bir sipariş tutarı satış raporunu nasıl etkiler?" : "How can a missing order amount affect a sales report?"}
          </div>
        </div>
        <ObserianFlow locale={locale} />
        <span className="inline-flex min-h-11 items-center gap-3 font-semibold underline underline-offset-[6px]">
          {tr ? "Örneği inceleyin" : "Explore the example"} <ArrowUpRight size={17} aria-hidden />
        </span>
      </Link>
    </aside>
  );
}
