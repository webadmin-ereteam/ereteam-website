"use client";
import { localizeTree } from "@/lib/website/localize";
import type { SiteLocale } from "@/lib/website/locales";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { contactSchema, type ContactFormData } from "@/lib/website/contact-form";
import { useSubmission, trackSubmission } from "@/hooks/useSubmission";
import { serviceInterest, productInterest, careerTopic, productFromInterest } from "@/lib/website/contact-intent";
import Link from "next/link";
import { Mail, Phone, CheckCircle, Loader2 } from "lucide-react";
type FormErrors = Partial<Record<keyof ContactFormData, string>>;
const initialForm: ContactFormData = {
    fullName: "",
    company: "",
    email: "",
    phone: "",
    country: "",
    areaOfInterest: "",
    message: "",
    position: "",
    cv: "",
};
const countries = [
    "United States",
    "Türkiye",
    "United Kingdom",
    "Germany",
    "France",
    "Netherlands",
    "UAE",
    "Saudi Arabia",
    "Other",
];
const areasOfInterest = [
    "Data, Cloud & AI",
    "Financial Performance & Intelligence",
    "Marketing Intelligence",
    "Obserian (Data Governance)",
    "Pharmeta (Product Data Management)",
    "Maturytics (Data Maturity)",
    "Partnership / Reseller",
    careerTopic,
    "Other",
];
export default function ContactPage({ locale = "en" }: {
    locale?: SiteLocale;
} = {}) {
    const formRef = useRef<HTMLFormElement>(null);
    const params = useSearchParams();
    const topic = params.get("topic");
    const position = topic === "careers" ? (params.get("position") || "").trim().slice(0, 160) : "";
    const area = topic === "careers" ? careerTopic : productInterest(params.get("product")) ?? serviceInterest(params.get("service")) ?? "";
    const submission = useSubmission();
    const [receipt, setReceipt] = useState("");
    const [form, setForm] = useState<ContactFormData>({ ...initialForm, areaOfInterest: area, position });
    const [errors, setErrors] = useState<FormErrors>({});
    const [submitted, setSubmitted] = useState(false);
    const [serviceError, setServiceError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const success = useRef<HTMLHeadingElement>(null);
    const career = form.areaOfInterest === careerTopic;
    useEffect(() => {
      setForm(previous => ({ ...previous, areaOfInterest: area, position }));
      setSubmitted(false);
      setServiceError("");
    }, [area, position]);
    useEffect(() => {
      if (!submitted || !success.current) return;
      success.current.focus({ preventScroll: true });
      success.current.scrollIntoView({ block: "center", behavior: "instant" });
    }, [submitted]);
    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        if (name === "areaOfInterest") setErrors({});
        // Clear error on change
        if (errors[name as keyof ContactFormData]) {
            setErrors((prev) => ({ ...prev, [name]: undefined }));
        }
    };
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        setServiceError("");
        const result = contactSchema.safeParse(form);
        if (!result.success) {
            const fieldErrors: FormErrors = {};
            result.error.issues.forEach((err) => {
                const field = err.path[0] as keyof ContactFormData;
                if (!fieldErrors[field]) {
                    fieldErrors[field] = err.message;
                }
            });
            setErrors(fieldErrors);
            const first = Array.from(formRef.current?.elements ?? []).find(el =>
              el instanceof HTMLElement && fieldErrors[el.getAttribute("name") as keyof ContactFormData]);
            if (first instanceof HTMLElement) first.focus();
            return;
        }
        const clean = result.data;
        const product = productFromInterest(clean.areaOfInterest);
        setErrors({});
        setIsSubmitting(true);
        const reference = submission.reference(clean);
        setReceipt(reference);
        const record = (status: "accepted" | "failed" | "unconfirmed") =>
          trackSubmission(career ? "careers" : "website_contact", status, reference,
            locale === "tr" ? "/tr/contact" : "/contact", locale, product);
        try {
            const res = await fetch("https://formspree.io/f/mykbnejw", {
                method: "POST", signal: AbortSignal.timeout(20_000),
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({
                    submission_id: reference,
                    name: clean.fullName,
                    company: clean.company,
                    email: clean.email,
                    phone: clean.phone,
                    country: clean.country,
                    area_of_interest: clean.areaOfInterest,
                    message: clean.message,
                    ...(career ? { position: clean.position, cv_url: clean.cv } : {}),
                }),
            });
            if (res.ok) {
                setSubmitted(true);
                record("accepted");
                submission.clear();
            }
            else {
                record("failed");
                setServiceError("Something went wrong. Please try again or email us directly.");
            }
        }
        catch {
            record("unconfirmed");
            setServiceError(locale === "tr" ? "Gönderim doğrulanamadı. Başvuru numaranızla bize ulaşabilirsiniz." : "Delivery could not be confirmed. Contact us with your reference number.");
        }
        finally {
            setIsSubmitting(false);
        }
    };
    const inputClass = (field: keyof ContactFormData) => `w-full px-4 py-2.5 rounded-lg border text-sm text-brand-dark bg-brand-light focus:outline-hidden focus:ring-2 focus:ring-brand-primary transition-colors ${errors[field]
        ? "border-red-400"
        : "border-gray-300 hover:border-gray-400"}`;
    return localizeTree((<>
      <section className="bg-brand-dark pb-8 pt-28 text-white sm:pb-12 sm:pt-36">
        <div className="site-container">
          <p className="site-kicker">{career ? "Careers" : "Contact"}</p>
          <h1 className="site-page-title site-page-title--compact mt-4">
            {career ? (locale === "tr" ? "Ekibimize katılın" : "Join our team")
              : (locale === "tr" ? "Projenizi konuşalım" : "Let’s talk about your project")}<span>.</span>
          </h1>
          <p className="mt-4 max-w-2xl leading-relaxed text-white/85 sm:text-lg">
            {career
              ? (locale === "tr" ? "Dilerseniz ilgilendiğiniz pozisyonu ve özgeçmiş bağlantınızı paylaşın." : "You can include the role you’re interested in and a link to your CV.")
              : (locale === "tr" ? "İhtiyacınızı anlatın veya ürünlerimizle ilgili sorunuzu ekibimize iletin." : "Tell us what you need or ask our team a question about our products.")}
          </p>
        </div>
      </section>

      <section className="bg-brand-light py-7 sm:py-10">
        <div className="site-container">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-12">
            {/* Contact Form */}
            <div className="lg:col-span-3">
              <div className="sm:rounded-2xl sm:border sm:border-gray-200 sm:bg-white sm:p-8">
                {submitted ? (<div role="status" className="flex flex-col items-center justify-center text-center py-12">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-5">
                      <CheckCircle size={32} className="text-green-600"/>
                    </div>
                    <h2 aria-live="polite" tabIndex={-1} ref={success} className="text-2xl font-extrabold text-brand-dark mb-3 scroll-mt-32">
                      {career ? "Application Received!" : "Message Received!"}
                    </h2>
                    <p className="mb-3 text-sm break-all">{locale === "tr" ? "Başvuru numarası" : "Reference"} · {receipt}</p>
                    <p className="text-text-muted max-w-sm">
                      {career ? "Thank you for your application." : "Thank you for reaching out. One of our experts will be in touch within one business day."}
                    </p>
                  </div>) : (<>
                    <h2 className="text-2xl font-semibold tracking-tight text-brand-dark mb-5">
                      {career ? "Your application" : "Send us a message"}
                    </h2>
                    <form data-contact-form ref={formRef} onSubmit={handleSubmit} className="space-y-5" noValidate>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        {/* Full Name */}
                        <div>
                          <label htmlFor="fullName" className="block text-sm font-medium text-brand-dark mb-1.5">
                            Full Name <span className="text-brand-magenta">*</span>
                          </label>
                          <input id="fullName" name="fullName" aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? "fullName-error" : undefined} type="text" placeholder="Jane Smith" value={form.fullName} onChange={handleChange} className={inputClass("fullName")}/>
                          {errors.fullName && (<p id="fullName-error" role="alert" className="mt-1 text-xs text-red-600">{errors.fullName}</p>)}
                        </div>

                        {/* Company */}
                        <div>
                          <label htmlFor="company" className="block text-sm font-medium text-brand-dark mb-1.5">
                            Company {career ? null : <span className="text-brand-magenta">*</span>}
                          </label>
                          <input id="company" name="company" aria-invalid={Boolean(errors.company)} aria-describedby={errors.company ? "company-error" : undefined} type="text" placeholder="Acme Corp" value={form.company} onChange={handleChange} className={inputClass("company")}/>
                          {errors.company && (<p id="company-error" role="alert" className="mt-1 text-xs text-red-600">{errors.company}</p>)}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        {/* Email */}
                        <div>
                          <label htmlFor="email" className="block text-sm font-medium text-brand-dark mb-1.5">
                            Email Address <span className="text-brand-magenta">*</span>
                          </label>
                          <input id="email" name="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} type="email" placeholder="jane@company.com" value={form.email} onChange={handleChange} className={inputClass("email")}/>
                          {errors.email && (<p id="email-error" role="alert" className="mt-1 text-xs text-red-600">{errors.email}</p>)}
                        </div>

                        {/* Phone */}
                        <div>
                          <label htmlFor="phone" className="block text-sm font-medium text-brand-dark mb-1.5">
                            Phone
                          </label>
                          <input id="phone" name="phone" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : undefined} type="tel" placeholder="+1 (555) 000-0000" value={form.phone} onChange={handleChange} className="w-full px-4 py-2.5 rounded-lg border border-gray-300 hover:border-gray-400 text-sm text-brand-dark bg-brand-light focus:outline-hidden focus:ring-2 focus:ring-brand-primary transition-colors"/>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        {/* Country */}
                        <div>
                          <label htmlFor="country" className="block text-sm font-medium text-brand-dark mb-1.5">
                            Country <span className="text-brand-magenta">*</span>
                          </label>
                          <select id="country" name="country" aria-invalid={Boolean(errors.country)} aria-describedby={errors.country ? "country-error" : undefined} value={form.country} onChange={handleChange} className={inputClass("country")}>
                            <option value="">Select country...</option>
                            {countries.map((c) => (<option key={c} value={c}>{c}</option>))}
                          </select>
                          {errors.country && (<p id="country-error" role="alert" className="mt-1 text-xs text-red-600">{errors.country}</p>)}
                        </div>

                        {/* Area of Interest */}
                        <div>
                          <label htmlFor="areaOfInterest" className="block text-sm font-medium text-brand-dark mb-1.5">
                            Area of Interest <span className="text-brand-magenta">*</span>
                          </label>
                          <select id="areaOfInterest" name="areaOfInterest" aria-invalid={Boolean(errors.areaOfInterest)} aria-describedby={errors.areaOfInterest ? "areaOfInterest-error" : undefined} value={form.areaOfInterest} onChange={handleChange} className={inputClass("areaOfInterest")}>
                            <option value="">Select topic...</option>
                            {areasOfInterest.map((a) => (<option key={a} value={a}>{a}</option>))}
                          </select>
                          {errors.areaOfInterest && (<p id="areaOfInterest-error" role="alert" className="mt-1 text-xs text-red-600">{errors.areaOfInterest}</p>)}
                        </div>
                      </div>

                      {career && <>
                        <div>
                          <label htmlFor="position" className="block text-sm font-medium text-brand-dark mb-1.5">Position (optional)</label>
                          <input id="position" name="position" maxLength={160} className={inputClass("position")} value={form.position} onChange={handleChange}/>
                        </div>
                        <div>
                          <label htmlFor="cv" className="block text-sm font-medium text-brand-dark mb-1.5">Link to your CV (optional)</label>
                          <input id="cv" name="cv" type="url" maxLength={2048} placeholder="https://…" className={inputClass("cv")} value={form.cv}
                            aria-invalid={Boolean(errors.cv)} aria-describedby={errors.cv ? "cv-error" : "cv-help"} onChange={handleChange}/>
                          <p id="cv-help" className="mt-1 text-xs text-text-muted">Share a view-only link that our team can access.</p>
                          {errors.cv && <p id="cv-error" role="alert" className="mt-1 text-xs text-red-700">{errors.cv}</p>}
                        </div>
                      </>}
                      {/* Message */}
                      <div>
                        <label htmlFor="message" className="block text-sm font-medium text-brand-dark mb-1.5">
                          Message <span className="text-brand-magenta">*</span>
                        </label>
                        <textarea id="message" name="message" aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "message-error" : undefined} rows={5} placeholder="Tell us about your project, challenge, or question..." value={form.message} onChange={handleChange} className={`${inputClass("message")} resize-none`}/>
                        {errors.message && (<p id="message-error" role="alert" className="mt-1 text-xs text-red-600">{errors.message}</p>)}
                      </div>

                      {serviceError && <p role="alert" className="text-sm text-red-800">{serviceError}<span className="block break-all">{receipt}</span></p>}
                      <button type="submit" disabled={isSubmitting} className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-brand-primary text-white font-semibold rounded-lg hover:bg-brand-primary/90 disabled:opacity-70 disabled:cursor-not-allowed transition-all">
                        {isSubmitting ? (<>
                            <Loader2 size={18} className="animate-spin"/>
                            Sending...
                          </>) : (career ? "Submit application" : "Send Message")}
                      </button>

                      {!career && <p className="text-xs text-text-muted text-center">We respond to all inquiries within 1 business day.</p>}
                      <p className="text-xs text-text-muted text-center leading-relaxed">
                        By submitting this form, you consent to Ereteam contacting you regarding your inquiry in accordance with our{" "}
                        <Link href="/privacy-policy" className="text-brand-primary underline underline-offset-2">
                          Privacy Policy
                        </Link>.
                      </p>
                    </form>
                  </>)}
              </div>
            </div>

            {/* Contact details */}
            <div className="lg:col-span-2 space-y-6">
              {/* General email */}
              <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-xs">
                <p className="text-xs font-semibold text-brand-magenta uppercase tracking-widest mb-2">General Inquiries</p>
                <h3 className="font-bold text-brand-dark mb-3">Email Us</h3>
                <a href="mailto:info@ereteam.com" className="flex items-center gap-2 text-sm text-text-body hover:text-brand-primary transition-colors">
                  <Mail size={16} className="text-brand-primary flex-shrink-0"/>
                  info@ereteam.com
                </a>
              </div>

              {/* US HQ */}
              <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-xs">
                <p className="text-xs font-semibold text-brand-magenta uppercase tracking-widest mb-2">US Headquarters</p>
                <h3 className="font-bold text-brand-dark mb-3">Ereteam Analytics USA HQ</h3>
                <p className="text-sm text-text-muted leading-relaxed mb-3">
                  39 Woodbrook Circle<br />Westfield, NJ 07090<br />New Jersey, USA
                </p>
                <a href="tel:+19733493440" className="flex items-center gap-2 text-sm text-text-body hover:text-brand-primary transition-colors">
                  <Phone size={14} className="text-brand-primary flex-shrink-0"/>
                  +1 (973) 349 3440
                </a>
              </div>

              {/* Turkey Operations */}
              <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-xs">
                <p className="text-xs font-semibold text-brand-magenta uppercase tracking-widest mb-2">Operations Center</p>
                <h3 className="font-bold text-brand-dark mb-3">Ereteam Operations Center</h3>
                <p className="text-sm text-text-muted leading-relaxed mb-3">
                  Mehmet Akif Mah. Tavukçuyolu Cad.<br />No:150 K:2 D:3<br />Ümraniye / İstanbul, Türkiye
                </p>
                <a href="tel:+902165184440" className="flex items-center gap-2 text-sm text-text-body hover:text-brand-primary transition-colors">
                  <Phone size={14} className="text-brand-primary flex-shrink-0"/>
                  +90 216 518 44 40
                </a>
              </div>


              {/* Response time */}
              {!career && <div className="bg-brand-primary/5 rounded-2xl p-6 border border-brand-primary/20">
                <p className="text-sm font-semibold text-brand-dark mb-1">
                  Response within one business day
                </p>
                <p className="text-sm text-text-muted">
                  We respond to all inquiries within 1 business day.
                </p>
              </div>}
            </div>
          </div>
        </div>
      </section>
    </>), locale);
}
