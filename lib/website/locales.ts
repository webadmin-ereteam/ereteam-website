export type SiteLocale = "en" | "tr";

export const QUALITY_GUIDE = "/insights/data-quality-tools";
const QUALITY_GUIDE_TR = "/tr/insights/veri-kalitesi-araclari";
export const corporatePaths = ["/", "/services", "/services/data-cloud-ai", "/services/financial-performance-intelligence", "/services/marketing-intelligence", "/products", "/products/obserian", "/products/pharmeta", "/products/maturytics", "/about", "/about/company", "/about/careers", "/partners", "/use-cases", "/insights", QUALITY_GUIDE, "/insights/guides", "/insights/articles", "/social-media", "/contact", "/privacy-policy"] as const;
export const guideRoutePairs = [
  ["/insights/guides", "/tr/rehberler"],
  ["/insights/guides/rolling-forecast", "/tr/rehberler/rolling-forecast"],
  ["/insights/guides/moving-from-excel-to-budget-planning", "/tr/rehberler/excelden-butce-planlamaya-gecis"],
  ["/insights/guides/scenario-planning", "/tr/rehberler/senaryo-planlama"],
  ["/insights/guides/workforce-budgeting", "/tr/rehberler/personel-butcesi"],
  ["/insights/guides/cash-flow-planning", "/tr/rehberler/nakit-akisi-planlama"],
  ["/insights/guides/budget-planning-implementation-checklist", "/tr/rehberler/butce-planlama-uygulama-kontrol-listesi"],
] as const;
const localizedPairs = [...guideRoutePairs, [QUALITY_GUIDE, QUALITY_GUIDE_TR]] as const;
export const FINANCE_PATH = "/services/financial-performance-intelligence";
export const consolidatedPaths: Record<string, string> = {
  [`/tr${QUALITY_GUIDE}`]: QUALITY_GUIDE_TR,
  "/services/ibm-planning-analytics": FINANCE_PATH,
  "/services/budget-planning": FINANCE_PATH,
  "/tr/cozumler/ibm-planning-analytics": `/tr${FINANCE_PATH}`,
  "/tr/cozumler/butce-planlama": `/tr${FINANCE_PATH}`,
  "/tr/basari-hikayeleri/bankacilik-butce-planlama": "/tr/use-cases/integrated-budget-planning-forecasting-platform",
  "/tr/basari-hikayeleri/bankacilik-is-gucu-planlama": "/tr/use-cases/hr-analytics-workforce-planning",
};

export function localeFromPath(path: string): SiteLocale { return path === "/tr" || path.startsWith("/tr/") ? "tr" : "en"; }
export function englishPath(path: string) {
  const [, raw, suffix] = path.match(/^([^?#]*)(.*)$/)!;
  return (localizedPairs.find(([, tr]) => tr === raw)?.[0] || (raw === "/tr" ? "/" : raw.startsWith("/tr/") ? raw.slice(3) : raw)) + suffix;
}
export function localizedPath(href: string, locale: SiteLocale): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const match = href.match(/^([^?#]*)(.*)$/)!;
  const raw = match[1].replace(/\/$/, "") || "/";
  const consolidated = consolidatedPaths[raw] || raw;
  const en = englishPath(consolidated);
  const guidePair = localizedPairs.find(([path]) => path === en);
  if (guidePair) return guidePair[locale === "tr" ? 1 : 0] + match[2];
  // Published articles retain their original English URLs and language.
  if (en.startsWith("/insights/articles/")) return en + match[2];
  const supported = corporatePaths.some((path) => path === en) || en.startsWith("/use-cases/");
  if (!supported) return consolidated + match[2];
  return (locale === "tr" ? `/tr${en === "/" ? "" : en}` : en) + match[2];
}

export function languageAlternates(path: string) {
  const en = localizedPath(path, "en");
  const tr = localizedPath(path, "tr");
  return en !== tr ? { en, "tr-TR": tr, "x-default": en } : undefined;
}
