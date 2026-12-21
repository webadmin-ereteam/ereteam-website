"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Globe2 } from "lucide-react";
import { usePageLanguage } from "./PageLanguage";
import { localizedPath } from "@/lib/website/locales";

function subscribeToSection(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

// Both languages share the same section IDs. Ignore stale or unknown fragments.
function activeSection() {
  const { hash } = window.location;
  const target = hash && document.getElementById(hash.slice(1));
  return target && target.matches("main :is(section,article,nav)") ? hash : "";
}

export default function LanguageSwitch({ light = false, onSelect }: { light?: boolean; onSelect?: () => void }) {
  const rawPath = usePathname();
  const path = rawPath === "/index" ? "/" : rawPath;
  const current = usePageLanguage(path);
  const query = useSearchParams().toString();
  const hash = useSyncExternalStore(subscribeToSection, activeSection, () => "");
  // Let the browser resolve section jumps without reusing a cached route fragment.
  const LanguageLink = hash ? "a" : Link;
  const destination = path + (query ? `?${query}` : "") + hash;

  if (path.startsWith("/insights/articles/")) {
    return <div data-no-localize="true" lang="tr" className={`flex flex-col whitespace-nowrap text-center text-[11px] leading-4 ${light ? "text-white" : "text-brand-dark"}`}>
      <span>{current === "tr" ? "Türkçe makale" : "İngilizce makale"}</span>
      <Link prefetch={false} href="/tr/insights/articles" hrefLang="tr" onClick={onSelect} aria-label="Türkçe makale dizinine dön" className="font-semibold underline underline-offset-2">
        Türkçe <span className="hidden sm:inline">makale </span>dizinine dön
      </Link>
    </div>;
  }
  return <div data-no-localize="true" role="group" aria-label={current === "tr" ? "Site dili" : "Site language"} className={`inline-flex h-10 shrink-0 items-center gap-0.5 rounded-full border p-1 ${light ? "border-white/35 bg-white/10 text-white" : "border-[#071A2A]/20 bg-[#eae5db]/60 text-[#071A2A]"}`}>
    <Globe2 size={14} strokeWidth={1.6} className="ml-2 mr-1 hidden opacity-65 min-[390px]:block" aria-hidden="true" />
    {(["en", "tr"] as const).map((locale) => <LanguageLink {...(hash ? {} : { prefetch: false })} key={locale} href={localizedPath(destination, locale)} hrefLang={locale} lang={locale} onClick={onSelect} aria-label={locale === "tr" ? "Türkçe" : "English"} aria-current={current === locale ? "true" : undefined} className={`flex h-8 min-w-9 items-center justify-center rounded-full px-2 min-[390px]:min-w-10 min-[390px]:px-2.5 text-[10px] font-bold tracking-[.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${current === locale ? light ? "bg-white text-[#071A2A] shadow-sm" : "bg-[#071A2A] text-white shadow-sm" : light ? "hover:bg-white/15" : "hover:bg-[#071A2A]/10"}`}>{locale === "tr" ? "TR" : "ENG"}</LanguageLink>)}
  </div>;
}
