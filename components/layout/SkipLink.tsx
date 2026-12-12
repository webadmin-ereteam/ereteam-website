"use client";
import { usePathname } from "next/navigation";
import { localeFromPath } from "@/lib/website/locales";
export default function SkipLink() {
  const path = usePathname();
  return <a href="#main-content" className="site-skip-link">{localeFromPath(path) === "tr" || path === "/spark" || path.startsWith("/spark/") ? "İçeriğe geç" : "Skip to content"}</a>;
}
