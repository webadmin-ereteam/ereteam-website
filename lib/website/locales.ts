export type SiteLocale = "en" | "tr";

export const corporatePaths = ["/", "/services", "/services/data-cloud-ai", "/services/financial-performance-intelligence", "/services/marketing-intelligence", "/products", "/products/obserian", "/products/pharmeta", "/products/maturytics", "/about", "/about/company", "/about/careers", "/partners", "/use-cases", "/insights/articles", "/social-media", "/contact", "/privacy-policy"] as const;
export const FINANCE_PATH = "/services/financial-performance-intelligence";
export const consolidatedPaths: Record<string, string> = {
  "/services/ibm-planning-analytics": FINANCE_PATH,
  "/services/budget-planning": FINANCE_PATH,
  "/tr/cozumler/ibm-planning-analytics": `/tr${FINANCE_PATH}`,
  "/tr/cozumler/butce-planlama": `/tr${FINANCE_PATH}`,
};

export function localeFromPath(path: string): SiteLocale { return path === "/tr" || path.startsWith("/tr/") ? "tr" : "en"; }
export function englishPath(path: string) { return path === "/tr" ? "/" : path.startsWith("/tr/") ? path.slice(3) : path; }
export function localizedPath(href: string, locale: SiteLocale): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const match = href.match(/^([^?#]*)(.*)$/)!;
  const raw = match[1].replace(/\/$/, "") || "/";
  const consolidated = consolidatedPaths[raw] || raw;
  const en = englishPath(consolidated);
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
