import { headers } from "next/headers";
import NotFoundRouteGuard from "@/components/website/NotFoundRouteGuard";
import Link from "next/link";
import { localizedPath } from "@/lib/website/locales";

export default async function NotFound() {
  const locale = (await headers()).get("x-ereteam-locale") === "tr" ? "tr" : "en";
  const tr = locale === "tr";
  return <NotFoundRouteGuard><section lang={locale} className="bg-[#071A2A] px-6 pb-24 pt-40 text-white"><div className="mx-auto max-w-3xl">
    <p className="site-kicker">404 · Ereteam</p>
    <h1 className="site-page-title mt-6">{tr ? "Bu sayfayı bulamadık." : "We couldn’t find this page."}</h1>
    <p className="mt-7 text-lg leading-8 text-white/75">{tr ? "Adres değişmiş veya bağlantı yanlış yazılmış olabilir. Ana sayfadan devam edebilir ya da içeriklerimizi keşfedebilirsiniz." : "The address may have changed or the link may be incorrect. Continue from our homepage or explore our resources."}</p>
    <div className="mt-9 flex flex-wrap gap-3"><Link href={localizedPath("/", locale)} className="site-button site-button--light">{tr ? "Ana sayfaya dönün" : "Go to homepage"}</Link><Link href={localizedPath("/insights", locale)} className="site-button site-button--ghost">{tr ? "Keşfet" : "Discover"}</Link></div>
  </div></section></NotFoundRouteGuard>;
}
