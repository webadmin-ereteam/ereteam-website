import { useRef } from "react";
import type { SiteLocale } from "@/lib/website/locales";

// Only the active draft lives in memory. Do not attach form contents to analytics.
export function useSubmission() {
  const draft = useRef<{ body: string; id: string } | null>(null);
  return {
    reference(payload: object) {
      const body = JSON.stringify(payload);
      if (draft.current?.body !== body) draft.current = { body, id: crypto.randomUUID() };
      return draft.current.id;
    },
    clear() { draft.current = null; },
  };
}

export function trackSubmission(channel: "website_chat" | "website_contact" | "careers",
    status: "accepted" | "failed" | "unconfirmed", id: string, path: string, locale: SiteLocale, product?: string) {
  if (!window.__cookieYesAnalyticsAllowed || !window.__ereteamGaInitialized) return;
  const event = status === "accepted" ? channel === "careers" ? "career_application" : "generate_lead" : "submission_" + status;
  try {
    window.gtag("event", event, { form_name: channel, submission_id: id,
      page_path: path, content_language: locale, ...(product ? { product } : {}) });
  } catch { /* Analytics must never change the delivery result. */ }
}
