import { useSubmission, trackSubmission } from "./useSubmission";
import { localeFromPath } from "@/lib/website/locales";
import { useRef, useState } from "react";

export interface LeadForm {
  name: string;
  email: string;
  company: string;
  message: string;
}

export function useLeadForm(pathname: string, locale = localeFromPath(pathname)) {
  const submission = useSubmission();
  const [reference, setReference] = useState("");
  const [showLead, setShowLead] = useState(false);
  const [leadForm, setLeadForm] = useState<LeadForm>({ name: "", email: "", company: "", message: "" });
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSent, setLeadSent] = useState(false);
  const [leadLoading, setLeadLoading] = useState(false);

  const current = useRef<AbortController | null>(null);
  const resetLeadForm = () => {
    submission.clear();
    setReference("");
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
    const payload = { ...leadForm, page: pathname };
    const submissionId = submission.reference(payload);
    setReference(submissionId);
    let rejected = false;
    try {
      const response = await fetch("/api/lead", {
        method: "POST", signal: AbortSignal.any([request.signal, AbortSignal.timeout(20_000)]),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, submissionId }),
      });
      rejected = !response.ok;
      if (!response.ok) throw new Error("Lead could not be submitted");
      if (current.current !== request) return;
      setLeadSent(true);
      setLeadForm({ name: "", email: "", company: "", message: "" });
      trackSubmission("website_chat", "accepted", submissionId, pathname, locale);
      submission.clear();
      setShowLead(false);
    } catch {
      if (current.current !== request) return;
      setLeadSent(false);
      trackSubmission("website_chat", rejected ? "failed" : "unconfirmed", submissionId, pathname, locale);
      setLeadError(!rejected ? (locale === "tr" ? "Gönderim doğrulanamadı." : "Delivery could not be confirmed.") : locale === "tr" ? "Talebiniz gönderilemedi. Yeniden deneyin veya bize e-posta gönderin." : "Your request could not be sent. Please try again or email us.");
    } finally {
      if (current.current === request) { current.current = null; setLeadLoading(false); }
    }
  };

  return {
    showLead,
    setShowLead,
    leadForm,
    setLeadForm,
    leadSent, reference,
    leadError,
    leadLoading,
    submitLead,
    resetLeadForm
  };
}
