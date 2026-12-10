import { localeFromPath } from "@/lib/website/locales";
import { useState } from "react";
import { Message } from "./useChat";

export interface LeadForm {
  name: string;
  email: string;
  company: string;
  message: string;
}

export function useLeadForm(pathname: string, setMessages: (fn: (prev: Message[]) => Message[]) => void) {
  const [showLead, setShowLead] = useState(false);
  const [leadForm, setLeadForm] = useState<LeadForm>({ name: "", email: "", company: "", message: "" });
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSent, setLeadSent] = useState(false);
  const [leadLoading, setLeadLoading] = useState(false);

  const resetLeadForm = () => {
    setShowLead(false);
    setLeadError(null);
    setLeadSent(false);
    setLeadForm({ name: "", email: "", company: "", message: "" });
  };

  const submitLead = async () => {
    if (!leadForm.name || !leadForm.email) return;
    if (leadLoading) return;
    setLeadError(null);
    setLeadLoading(true);
    try {
      const response = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...leadForm, page: pathname }),
      });
      if (!response.ok) throw new Error("Lead could not be submitted");
      setLeadSent(true);
      if (window.__cookieYesAnalyticsAllowed && window.__ereteamGaInitialized) {
        window.gtag("event", "generate_lead", { form_name: "website_chat", page_path: pathname, content_language: localeFromPath(pathname) });
      }
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: localeFromPath(pathname) === "tr" ? `Teşekkürler, ${leadForm.name}! Ekibimiz **${leadForm.email}** adresiniz üzerinden bir iş günü içinde sizinle iletişime geçecek. Bu sırada [hizmetlerimizi](/tr/services) veya [başarı hikâyelerimizi](/tr/use-cases) inceleyebilirsiniz.` : `Thanks, ${leadForm.name}! One of our experts will reach out to you at **${leadForm.email}** within one business day. In the meantime, feel free to explore our [services](/services) or [success stories](/use-cases).`,
      }]);
      setShowLead(false);
    } catch {
      setLeadSent(false);
      setLeadError(localeFromPath(pathname) === "tr" ? "Talebiniz gönderilemedi. Yeniden deneyin veya bize e-posta gönderin." : "Your request could not be sent. Please try again or email us.");
    } finally {
      setLeadLoading(false);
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
