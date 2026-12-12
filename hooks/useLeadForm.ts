import { localeFromPath } from "@/lib/website/locales";
import { useRef, useState } from "react";

export interface LeadForm {
  name: string;
  email: string;
  company: string;
  message: string;
}

export function useLeadForm(pathname: string) {
  const [showLead, setShowLead] = useState(false);
  const [leadForm, setLeadForm] = useState<LeadForm>({ name: "", email: "", company: "", message: "" });
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSent, setLeadSent] = useState(false);
  const [leadLoading, setLeadLoading] = useState(false);

  const current = useRef<AbortController | null>(null);
  const resetLeadForm = () => {
    current.current?.abort();
    current.current = null;
    setLeadLoading(false);
    setShowLead(false);
    setLeadError(null);
    setLeadSent(false);
    setLeadForm({ name: "", email: "", company: "", message: "" });
  };

  const submitLead = async () => {
    if (!leadForm.name.trim() || !leadForm.email.trim() || current.current) return;
    const request = new AbortController();
    current.current = request;
    setLeadError(null);
    setLeadLoading(true);
    try {
      const response = await fetch("/api/lead", {
        method: "POST", signal: request.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...leadForm, page: pathname }),
      });
      if (!response.ok) throw new Error("Lead could not be submitted");
      if (current.current !== request) return;
      setLeadSent(true);
      setLeadForm({ name: "", email: "", company: "", message: "" });
      if (window.__cookieYesAnalyticsAllowed && window.__ereteamGaInitialized) {
        window.gtag("event", "generate_lead", { form_name: "website_chat", page_path: pathname, content_language: localeFromPath(pathname) });
      }
      setShowLead(false);
    } catch {
      if (current.current !== request) return;
      setLeadSent(false);
      setLeadError(localeFromPath(pathname) === "tr" ? "Talebiniz gönderilemedi. Yeniden deneyin veya bize e-posta gönderin." : "Your request could not be sent. Please try again or email us.");
    } finally {
      if (current.current === request) { current.current = null; setLeadLoading(false); }
    }
  };

  return {
    showLead,
    setShowLead,
    leadForm,
    setLeadForm,
    leadSent,
    leadError,
    leadLoading,
    submitLead,
    resetLeadForm
  };
}
