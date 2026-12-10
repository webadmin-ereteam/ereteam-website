import { translateText } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";

type Translatable = { tr?: Record<string, unknown> };
export function localizedDocument<T extends Translatable>(document: T, fields: string[], locale: SiteLocale): T {
  if (locale === "en") return document;
  const output = { ...document } as Record<string, unknown>;
  const source = document as Record<string, unknown>;
  for (const field of fields) {
    const translated = document.tr?.[field];
    if ((typeof translated === "string" && translated.trim()) || (Array.isArray(translated) && translated.length)) output[field] = translated;
    else if (typeof source[field] === "string") output[field] = translateText(source[field], locale);
    else if (Array.isArray(source[field])) output[field] = source[field].map((value: unknown) => typeof value === "string" ? translateText(value, locale) : value);
  }
  return output as T;
}
