import { cloneElement, isValidElement, type ReactNode, type ReactElement } from "react";
import dictionary from "@/content/website/tr.json";
import { localizedPath, type SiteLocale } from "./locales";

const translations: Record<string, string> = dictionary;

export function translateText(text: string, locale: SiteLocale = "en"): string {
  if (locale === "en") return text;
  const key = text.replace(/\s+/g, " ").trim();
  const translated = translations[key];
  if (!translated) {
    const count = key.match(/^(\d+) (documented outcomes|platform relationships)$/);
    if (count) return `${count[1]} ${count[2] === "documented outcomes" ? "uygulama örneği" : "teknoloji iş ortağı"}`;
    const slide = key.match(/^Show (.+) slide$/);
    if (slide) return `${translateText(slide[1], locale)} slaydını göster`;
    const menu = key.match(/^Toggle (.+)$/);
    if (menu) return `${translateText(menu[1], locale)} menüsünü aç veya kapat`;
    const view = key.match(/^View (Obserian|Pharmeta|Maturytics)$/);
    if (view) return `${view[1]} ürününü inceleyin`;
    return text;
  }
  return `${/^\s/.test(text) ? " " : ""}${translated}${/\s$/.test(text) ? " " : ""}`;
}

/** Localize rendered copy while reusing the exact same page and component layouts.
 * Data keys, filters, product names, event handlers and source publications stay intact.
 */
export function localizeTree(node: ReactNode, locale: SiteLocale): ReactNode {
  if (locale === "en") return node;
  if (typeof node === "string") return translateText(node, locale);
  if (Array.isArray(node)) return node.map((child, index) => {
    const translated = localizeTree(child, locale);
    return isValidElement(translated) && translated.key === null
      ? cloneElement(translated, { key: `localized-${index}` })
      : translated;
  });
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<Record<string, unknown>>;
  const props = element.props;
  if (props["data-no-localize"] || props.lang === "en" || (typeof element.type === "string" && ["script", "style", "code", "pre"].includes(element.type))) return element;
  const next: Record<string, unknown> = {};
  for (const key of ["alt", "title", "placeholder", "aria-label"]) {
    if (typeof props[key] === "string") next[key] = translateText(props[key], locale);
  }
  if (typeof props.href === "string") next.href = localizedPath(props.href, locale);
  if (props.children !== undefined) next.children = localizeTree(props.children as ReactNode, locale);
  return cloneElement(element, next);
}
