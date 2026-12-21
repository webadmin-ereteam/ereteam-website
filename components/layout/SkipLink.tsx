"use client";
import { usePathname } from "next/navigation";
import { usePageLanguage } from "@/components/layout/PageLanguage";
export default function SkipLink() {
  const path = usePathname();
  return <a href="#main-content" className="site-skip-link">{usePageLanguage(path) === "tr" || path === "/spark" || path.startsWith("/spark/") ? "İçeriğe geç" : "Skip to content"}</a>;
}
