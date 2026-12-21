"use client";

import { usePageLanguage } from "./layout/PageLanguage";
import { useLayoutEffect } from "react";
import { translateCookieBanner } from "@/lib/website/cookie-language";
import { usePathname } from "next/navigation";

// CookieYes (app/layout.tsx) is a raw <Script>, not a React component, so it
// can't self-check the route the way Navbar/Footer/ChatWidget do — it renders
// its banner straight into the DOM regardless of path. On /presales pages
// (internal admin tool + no-login customer portal) it was overlapping the UI
// and swallowing clicks (confirmed live — it blocked the admin logout
// button). This just hides/disables it there; the script itself still loads
// unconditionally so marketing-site consent behavior is unaffected.
export default function CookieBannerGate() {
  const pathname = usePathname();
  const turkish = usePageLanguage(pathname) === "tr";
  useLayoutEffect(() => {
    if (turkish) return translateCookieBanner();
  }, [turkish]);
  if (!pathname.startsWith("/presales") && !pathname.startsWith("/spark")) return <style>{`
    @media (max-width: 560px) {
      .cky-consent-container .cky-consent-bar { padding: 14px 16px !important; }
      .cky-consent-container .cky-notice-content-wrapper { padding: 0 !important; }
      .cky-consent-container :is(.cky-title, .cky-notice-des, .cky-notice-btn-wrapper) { padding-inline: 0 !important; }
      .cky-consent-container .cky-title { margin-bottom: 6px !important; font-size: 16px !important; }
      .cky-consent-container .cky-notice-des p { font-size: 13px !important; line-height: 1.4 !important; }
      .cky-consent-container .cky-notice-btn-wrapper { display: grid !important; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 10px !important; }
      .cky-consent-container .cky-notice-btn-wrapper .cky-btn-customize { grid-column: 1 / -1; }
      .cky-consent-container .cky-notice-btn-wrapper .cky-btn { padding: 6px 4px !important; font-size: 13px !important; width: 100% !important; }
      body:has(footer [data-cookie-settings]) .cky-btn-revisit-wrapper { display: none !important; }
      .cky-consent-container .cky-notice-btn-wrapper button { margin: 0 !important; min-height: 44px; order: 0 !important; }
    }
  `}</style>;

  return (
    <style>{`
      .cky-consent-container, .cky-modal, .cky-overlay, .cky-btn-revisit-wrapper, #cookieyes {
        display: none !important;
        pointer-events: none !important;
      }
    `}</style>
  );
}
