import type { ReactNode } from "react";
import type { SiteLocale } from "@/lib/website/locales";

export default function ComparisonScroller({ children, locale = "en" }: { children: ReactNode; locale?: SiteLocale }) {
  return <>
    <p className="mb-3 text-right text-xs text-text-muted md:hidden">{locale === "tr" ? "Kaydırarak karşılaştırın →" : "Swipe to compare →"}</p>
    <div role="region" aria-label={locale === "tr" ? "Ürün karşılaştırması" : "Product comparison"} tabIndex={0} className="max-w-full overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-xs focus-visible:outline-2 focus-visible:outline-offset-4">
      <div className="min-w-[640px]">{children}</div>
    </div>
  </>;
}
