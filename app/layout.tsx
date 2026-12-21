import { PageLanguage } from "@/components/layout/PageLanguage";
import { headers } from "next/headers";
import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import SkipLink from "@/components/layout/SkipLink";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import LazyChatWidget from "@/components/LazyChatWidget";
import CookieBannerGate from "@/components/CookieBannerGate";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import JsonLd from "@/components/seo/JsonLd";
import { organizationSchema, SITE_URL, websiteSchema } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    template: "%s | Ereteam",
    default: "Ereteam | Where Data Comes Alive",
  },
  description:
    "Ereteam is an enterprise data & analytics consultancy with 25 years of expertise. We help organizations unlock the value in their data through cloud, AI, financial intelligence, and marketing analytics.",
  keywords: [
    "data analytics",
    "enterprise data",
    "cloud analytics",
    "AI",
    "financial intelligence",
    "marketing intelligence",
    "data consultancy",
  ],
  authors: [{ name: "Ereteam", url: SITE_URL }],
  creator: "Ereteam",
  publisher: "Ereteam",
  category: "Enterprise Data & Analytics Consulting",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Ereteam",
    title: "Ereteam | Where Data Comes Alive",
    description:
      "25 years of enterprise data & analytics expertise. HQ in USA, operations in Türkiye.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Ereteam — Where Data Comes Alive" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Ereteam | Where Data Comes Alive",
    description: "25 years of enterprise data and analytics expertise.",
    images: ["/opengraph-image"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const request = await headers();
  const slug = request.get("x-ereteam-article");
  const article = slug && /^[a-z0-9-]+$/.test(slug)
    ? (await (await import("@/lib/website/article-request")).articleForRequest(slug)).article
    : undefined;
  const locale = article?.language ?? (request.get("x-ereteam-locale") === "tr" ? "tr" : "en");
  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <head>
        <meta name="business-profile-verification" content="GtDSSrWQpSSr7up_RjMbtqL1GzXa5OGArwE8LwzwPQ0" />
        <link rel="alternate" type="application/rss+xml" title="Ereteam Articles" href="https://www.ereteam.com/insights/feed.xml" />
        <script
          id="google-consent-default"
          dangerouslySetInnerHTML={{
            __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            window.gtag = window.gtag || gtag;
            gtag('consent', 'default', {
              analytics_storage: 'denied',
              ad_storage: 'denied',
              ad_user_data: 'denied',
              ad_personalization: 'denied',
              wait_for_update: 2000
            });

            document.addEventListener('cookieyes_banner_load', function(event) {
              window.__cookieYesAnalyticsAllowed = Boolean(
                event.detail && event.detail.categories && event.detail.categories.analytics
              );
            });

            document.addEventListener('cookieyes_banner_loaded', function(event) {
              if (event.detail && event.detail.categories) {
                window.__cookieYesAnalyticsAllowed = Boolean(event.detail.categories.analytics);
              }
            });

            document.addEventListener('cookieyes_consent_update', function(event) {
              window.__cookieYesAnalyticsAllowed = Boolean(
                event.detail && event.detail.accepted && event.detail.accepted.includes('analytics')
              );
            });
          `,
          }}
        />
        <Script
          id="cookieyes"
          src="https://cdn-cookieyes.com/client_data/e2d3115991fe36595be306d4bbde31b9/script.js"
          strategy="beforeInteractive"
        />
      </head>
      <body className="font-sans antialiased bg-[#f7f5ef] text-text-body">
        <JsonLd data={[organizationSchema, websiteSchema]} />
        <PageLanguage initial={article ? { path: "/insights/articles/" + article.slug, language: locale } : undefined}>
        <SkipLink />
        <CookieBannerGate />
        <GoogleAnalytics />
        <Navbar />
        <main id="main-content">{children}</main>
        <Footer />
        <LazyChatWidget />
        </PageLanguage>
      </body>
    </html>
  );
}
