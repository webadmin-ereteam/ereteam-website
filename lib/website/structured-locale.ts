import { translateText } from "./localize";
import { localizedPath, type SiteLocale } from "./locales";
const translatable = new Set(["name", "headline", "description", "serviceType", "articleSection", "qualifications"]);
const urlKeys = new Set(["url", "item", "mainEntityOfPage", "@id"]);
export function localizeStructuredData(value: unknown, locale: SiteLocale, key = ""): unknown {
  if (locale === "en") return value;
  if (typeof value === "string") {
    if (key === "inLanguage") return "tr-TR";
    if (translatable.has(key)) return translateText(value, locale);
    if (urlKeys.has(key) && value.startsWith("https://www.ereteam.com") && !/\/#(?:organization|website)$/.test(value)) {
      const url = new URL(value); url.pathname = localizedPath(url.pathname, locale); return url.toString();
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => localizeStructuredData(item, locale, key));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, localizeStructuredData(item, locale, name)]));
  return value;
}
