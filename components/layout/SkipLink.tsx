"use client";
import { usePathname } from "next/navigation";
import { localeFromPath } from "@/lib/website/locales";
export default function SkipLink() {
  return <a href="#main-content" className="site-skip-link">{localeFromPath(usePathname()) === "tr" ? "İçeriğe geç" : "Skip to content"}</a>;
}
