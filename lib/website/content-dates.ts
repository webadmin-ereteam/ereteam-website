import revisions from "@/content/website/revisions.json";
import { englishPath } from "./locales";

/** Authored copy dates are maintained with the source, never replaced with request time. */
export function websiteRevision(path: string): Date {
  const pages: Record<string, string> = revisions.pages;
  return new Date(pages[englishPath(path)] || revisions.default);
}

export function latestContentDate(...values: Array<string | Date | undefined>): Date | undefined {
  const dates = values.map((value) => value instanceof Date ? value.getTime() : value ? Date.parse(value) : NaN).filter(Number.isFinite);
  return dates.length ? new Date(Math.max(...dates)) : undefined;
}
