"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Globe2 } from "lucide-react";
import { localeFromPath, localizedPath } from "@/lib/website/locales";

export default function LanguageSwitch({ light = false, onSelect }: { light?: boolean; onSelect?: () => void }) {
  const path = usePathname();
  const current = localeFromPath(path);
  const query = useSearchParams().toString();
  const destination = path + (query ? `?${query}` : "");
  return <div data-no-localize="true" role="group" aria-label={current === "tr" ? "Site dili" : "Site language"} className={`inline-flex h-10 shrink-0 items-center gap-0.5 rounded-full border p-1 ${light ? "border-white/35 bg-white/10 text-white" : "border-[#071A2A]/20 bg-[#eae5db]/60 text-[#071A2A]"}`}>
    <Globe2 size={14} strokeWidth={1.6} className="ml-2 mr-1 opacity-65" aria-hidden="true" />
    {(["en", "tr"] as const).map((locale) => <Link key={locale} href={localizedPath(destination, locale)} hrefLang={locale} lang={locale} onClick={onSelect} aria-label={locale === "tr" ? "Türkçe" : "English"} aria-current={current === locale ? "true" : undefined} className={`flex h-8 min-w-10 items-center justify-center rounded-full px-2.5 text-[10px] font-bold tracking-[.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${current === locale ? light ? "bg-white text-[#071A2A] shadow-sm" : "bg-[#071A2A] text-white shadow-sm" : light ? "hover:bg-white/15" : "hover:bg-[#071A2A]/10"}`}>{locale === "tr" ? "TR" : "ENG"}</Link>)}
  </div>;
}
