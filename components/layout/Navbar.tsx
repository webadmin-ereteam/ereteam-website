"use client";
import { localizeTree } from "@/lib/website/localize";
import { QUALITY_GUIDE, type SiteLocale } from "@/lib/website/locales";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePublicOverlay } from "@/components/website/usePublicOverlay";
import LanguageSwitch from "./LanguageSwitch";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
type NavItem = {
    label: string;
    href: string;
    children?: readonly NavItem[];
};
type NavGroup = {
    label: string;
    href: string;
    items: readonly NavItem[];
};
const groups: readonly NavGroup[] = [
    {
        label: "Services",
        href: "/services",
        items: [
            { label: "Data, Cloud & AI", href: "/services/data-cloud-ai" },
            { label: "Financial Performance", href: "/services/financial-performance-intelligence" },
            { label: "Marketing Intelligence", href: "/services/marketing-intelligence" },
        ],
    },
    {
        label: "Technologies",
        href: "/products",
        items: [
            {
                label: "Ereteam Products",
                href: "/products",
                children: [
                    { label: "Obserian", href: "/products/obserian" },
                    { label: "Pharmeta", href: "/products/pharmeta" },
                    { label: "Maturytics", href: "/products/maturytics" },
                ],
            },
            { label: "Partners", href: "/partners" },
        ],
    },
    {
        label: "Company",
        href: "/about",
        items: [
            { label: "About Ereteam", href: "/about/company" },
            { label: "Careers", href: "/about/careers" },
        ],
    },
    {
        label: "Discover",
        href: "/insights",
        items: [
            { label: "Articles", href: "/insights/articles" },
            { label: "Planning Guides", href: "/insights/guides" },
            { label: "Data Quality Guide", href: QUALITY_GUIDE },
            { label: "Success Stories", href: "/use-cases" },
            { label: "Ereteam on LinkedIn", href: "/social-media" },
        ],
    },
];
export default function Navbar() {
    const pathname = usePathname();
    const locale = pathname.startsWith("/tr") ? "tr" as SiteLocale : "en" as SiteLocale;
    const [scrolled, setScrolled] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [openGroup, setOpenGroup] = useState<string | null>(null);
    const [desktopGroup, setDesktopGroup] = useState<string | null>(null);
    const internal = pathname.startsWith("/presales") || pathname.startsWith("/spark");
    const overHero = (pathname === "/" || pathname === "/tr") && !scrolled && !mobileOpen;
    useEffect(() => {
        document.documentElement.lang = pathname.startsWith("/spark") ? "tr" : locale;
    }, [pathname, locale]);
    useEffect(() => {
        if (pathname !== "/" && pathname !== "/tr") return;
        let previous: boolean | undefined;
        const onScroll = () => {
            const next = window.scrollY > 24;
            if (next !== previous) {
                previous = next;
                setScrolled(next);
            }
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [pathname]);
    const menuRef = useRef<HTMLElement>(null);
    const menuButtonRef = useRef<HTMLButtonElement>(null);
    const closeMenu = useCallback(() => setMobileOpen(false), []);
    useEffect(() => {
      setMobileOpen(false);
      setOpenGroup(null);
      setDesktopGroup(null);
    }, [pathname]);
    usePublicOverlay(mobileOpen && !internal, menuRef, closeMenu, menuButtonRef);
    useEffect(() => {
      const handleResize = () => {
        if (window.innerWidth >= 1280) setMobileOpen(false);
        else setDesktopGroup(null);
      };
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }, []);
    if (internal)
        return null;
    const navGroups = groups;
    const ink = overHero ? "text-white" : "text-brand-dark";
    return localizeTree((<header ref={menuRef} role={mobileOpen ? "dialog" : undefined} aria-modal={mobileOpen ? true : undefined} aria-label={mobileOpen ? "Site menu" : undefined} data-mobile-menu-open={mobileOpen ? "true" : undefined} onClickCapture={(event) => {
      if (event.target instanceof Element && event.target.closest("a")) setDesktopGroup(null);
    }} className={`site-header fixed inset-x-0 top-0 z-50 border-b transition-colors duration-500 ${overHero ? "border-white/20 bg-transparent" : "border-[#071A2A]/10 bg-[#f9f7f2]"}`}>
      <nav className="site-container flex h-[74px] items-center justify-between lg:h-[86px]" aria-label="Primary navigation" lang={locale}>
        <Link prefetch={false} href="/" className="relative z-50 flex items-center" aria-label="Ereteam home" onClick={() => setMobileOpen(false)}>
          <Image src="/logos/ereteam-logo.png" alt="Ereteam" width={115} height={66} priority className={`h-[43px] w-auto transition min-[360px]:h-[54px] sm:h-[66px] ${overHero ? "brightness-0 invert" : ""}`}/>
        </Link>

        <div className="hidden h-full items-center xl:flex">
          {navGroups.map((group) => (<div key={group.label} className="relative flex h-full items-center"
              onPointerEnter={(event) => { if (event.pointerType !== "touch") setDesktopGroup(group.label); }}
              onPointerLeave={(event) => {
                const focused = document.activeElement;
                if (!(focused instanceof Element && event.currentTarget.contains(focused) && focused.matches(":focus-visible"))) setDesktopGroup(null);
              }}
              onFocusCapture={() => setDesktopGroup(group.label)}
              onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDesktopGroup(null); }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.currentTarget.querySelector("a")?.focus();
                  setDesktopGroup(null);
                }
              }}>
              <Link href={group.href} aria-expanded={desktopGroup === group.label} aria-controls={`desktop-group-${group.label.toLowerCase()}`} className={`flex h-full items-center gap-1 px-4 text-[12px] font-semibold uppercase tracking-[.1em] ${ink}`}>
                {group.label}<ChevronDown size={13} className={`transition-transform ${desktopGroup === group.label ? "rotate-180" : ""}`}/>
              </Link>
              <div id={`desktop-group-${group.label.toLowerCase()}`} className={`absolute left-0 top-full w-[310px] border border-[#071A2A]/10 bg-[#f9f7f2] p-2 transition-all duration-200 ${desktopGroup === group.label ? "visible translate-y-0 opacity-100" : "invisible translate-y-2 opacity-0"}`}>
                {group.items.map((item) => (<div key={item.href} className="border-b border-[#071A2A]/10 last:border-0">
                    <Link href={item.href} className="flex items-center px-4 py-4 text-sm text-brand-dark transition-colors hover:bg-[#f3f0e8] hover:text-brand-primary">
                      {item.label}
                    </Link>
                    {item.children && (<div className="mx-4 mb-3 border-l border-[#B96F38]/35 pl-3">
                        {item.children.map((child) => (<Link key={child.href} href={child.href} className="block px-3 py-2 text-[13px] text-text-muted transition-colors hover:bg-[#f3f0e8] hover:text-brand-primary">
                            {child.label}
                          </Link>))}
                      </div>)}
                  </div>))}
              </div>
            </div>))}
          <div className="ml-3"><Suspense fallback={<span className="inline-block h-10 w-24 sm:w-32" />}><LanguageSwitch light={overHero} /></Suspense></div>
          <Link href="/contact" className={`ml-5 inline-flex min-h-11 items-center border px-5 text-[11px] font-bold uppercase tracking-[.12em] transition-colors ${overHero ? "border-white/60 text-white hover:bg-white hover:text-brand-dark" : "border-brand-dark bg-brand-dark text-white hover:bg-[#B96F38] hover:border-[#B96F38]"}`}>Contact</Link>
        </div>

        <div className="ml-auto mr-3 xl:hidden"><Suspense fallback={<span className="inline-block h-10 w-24 sm:w-32" />}><LanguageSwitch light={overHero} onSelect={() => setMobileOpen(false)} /></Suspense></div>
        <button ref={menuButtonRef} type="button" aria-controls="public-mobile-menu" aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen} onClick={() => setMobileOpen((value) => !value)} className={`relative z-50 flex h-11 w-11 items-center justify-center border xl:hidden ${mobileOpen ? "border-brand-dark text-brand-dark" : overHero ? "border-white/50 text-white" : "border-brand-dark/30 text-brand-dark"}`}>
          {mobileOpen ? <X size={22}/> : <Menu size={22}/>}
        </button>
      </nav>

      {mobileOpen && (<div id="public-mobile-menu" className="absolute left-0 right-0 top-full z-40 h-[calc(100dvh-74px)] lg:h-[calc(100dvh-86px)] overflow-y-auto bg-[#f3f0e8] px-1 pb-10 xl:hidden">
          <div className="site-container border-t border-brand-dark/15">
            {navGroups.map((group) => (<div key={group.label} className="border-b border-brand-dark/15">
                <div className="flex items-center">
                  <Link href={group.href} onClick={() => setMobileOpen(false)} className="flex flex-1 items-center py-5 text-xl text-brand-dark">{group.label}</Link>
                  <button type="button" className="h-12 w-12" aria-expanded={openGroup === group.label} aria-controls={`mobile-group-${group.label.toLowerCase()}`} aria-label={`Toggle ${group.label}`} onClick={() => setOpenGroup(openGroup === group.label ? null : group.label)}><ChevronDown className={`mx-auto transition ${openGroup === group.label ? "rotate-180" : ""}`}/></button>
                </div>
                {openGroup === group.label && (<div id={`mobile-group-${group.label.toLowerCase()}`} className="pb-4 pl-7">
                    {group.items.map((item) => (<div key={item.href} className="border-l border-brand-dark/15 pl-4">
                        <Link href={item.href} onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-brand-dark">{item.label}</Link>
                        {item.children && (<div className="pb-2 pl-4">
                            {item.children.map((child) => (<Link key={child.href} href={child.href} onClick={() => setMobileOpen(false)} className="block py-2 text-sm text-text-muted">{child.label}</Link>))}
                          </div>)}
                      </div>))}
                  </div>)}
              </div>))}
            <Link href="/contact" onClick={closeMenu} className="site-button mt-7 w-full">Start a conversation</Link>
            <p className="site-kicker mb-2 mt-10">{locale === "tr" ? "Hızlı erişim" : "Quick links"}</p>
            {[
              ["/services/financial-performance-intelligence#budget-planning", "Budget planning"],
              ["/products/obserian", "Obserian"],
              ["/use-cases", "Success stories"],
            ].map(([href, label]) => (
              <Link key={href} href={href} onClick={closeMenu} className="flex min-h-12 items-center justify-between border-b border-brand-dark/15 py-3 pr-3 text-brand-dark">
                {label} <ArrowUpRight size={17} aria-hidden />
              </Link>
            ))}
          </div>
        </div>)}
    </header>), locale);
}
