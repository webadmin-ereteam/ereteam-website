import examples from "@/content/website/planning-examples.json";
import { englishPath, type SiteLocale } from "./locales";

export function planningExample(path: string, locale: SiteLocale) {
  const key = englishPath(path).split(/[?#]/)[0];
  return Object.hasOwn(examples, key) ? examples[key as keyof typeof examples][locale] : undefined;
}

export function planningExampleContext(path: string, locale: SiteLocale): string {
  const example = planningExample(path, locale);
  if (!example) return "";
  return `ILLUSTRATIVE EXAMPLE, NOT A CUSTOMER RESULT: ${example.title}\n${example.intro}\n${example.columns.join(" | ")}\n${example.rows.map((row) => row.join(" | ")).join("\n")}\n${example.note}`;
}
