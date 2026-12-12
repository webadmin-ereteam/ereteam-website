"use client";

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
  const turkish = pathname === "/tr" || pathname.startsWith("/tr/");
  useLayoutEffect(() => {
    if (turkish) return translateCookieBanner();
  }, [turkish]);
  if (turkish) return <style>{`
    @media (max-width: 560px) {
      .cky-consent-container .cky-consent-bar { padding: 14px 16px !important; }
      .cky-consent-container .cky-title { margin-bottom: 6px !important; font-size: 16px !important; }
      .cky-consent-container .cky-notice-des p { font-size: 13px !important; line-height: 1.4 !important; }
      .cky-consent-container .cky-notice-btn-wrapper { gap: 6px; margin-top: 10px !important; }
      .cky-consent-container .cky-notice-btn-wrapper button { margin: 0 !important; min-height: 42px; }
    }
  `}</style>;
  if (!pathname.startsWith("/presales") && !pathname.startsWith("/spark")) return null;

  return (
    <style>{`
      .cky-consent-container, .cky-modal, .cky-overlay, .cky-btn-revisit-wrapper, #cookieyes {
        display: none !important;
        pointer-events: none !important;
      }
    `}</style>
  );
}
