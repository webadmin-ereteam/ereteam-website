/** @type {import('next').NextConfig} */
const nextConfig = {
  // Stops leaking "Next.js" (and its version, via other means) in responses —
  // trivial info disclosure, no reason to keep it.
  poweredByHeader: false,
  images: {
    qualities: [65, 75],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "drive.google.com",
        pathname: "/thumbnail",
      },
      {
        protocol: "https",
        hostname: "media.licdn-ei.com",
      },
      {
        protocol: "https",
        hostname: "media.licdn.com",
      },
    ],
  },
  async redirects() {
    return [
      { source: "/index", destination: "/", permanent: true },
      { source: "/solutions/planning-forecasting", destination: "/services/financial-performance-intelligence", permanent: true },
      { source: "/contact-us", destination: "/contact", permanent: true },
      { source: "/ereteam", destination: "/about/company", permanent: true },
      { source: "/buyuk_veri.asp", destination: "/services/data-cloud-ai", permanent: true },
      { source: "/services/operate", destination: "/services", permanent: true },
      { source: "/services/implement", destination: "/services", permanent: true },
      { source: "/tech-partners/products", destination: "/partners", permanent: true },
      { source: "/solutions/data-prep-governance", destination: "/services/data-cloud-ai", permanent: true },
      { source: "/wp-content/uploads/2022/04/kisisel_veri_saklama_ve_imha_politikasi.pdf", destination: "/docs/kisisel_veri_saklama_ve_imha_politikasi.pdf", permanent: true },
      { source: "/wp-content/uploads/2022/04/calisan_adayi_aydinlatma_metni.pdf", destination: "/docs/calisan_adayi_aydinlatma_metni.pdf", permanent: true },
      { source: "/wp-content/uploads/2022/04/veri_sahibi_talep_formu.pdf", destination: "/docs/veri_sahibi_talep_formu.pdf", permanent: true },
      { source: "/blog", destination: "/insights/articles", permanent: true },
      { source: "/news/:path*", destination: "/social-media", permanent: true },
      { source: "/about/certifications", destination: "/about/company", permanent: true },
      { source: "/industry-expertise/:path*", destination: "/use-cases", permanent: true },
      { source: "/success-stories/:path*", destination: "/use-cases", permanent: true },
    ];
  },
  async headers() {
    return [
      // Public HTML only. The Turkish router also serves live articles, search,
      // social pages and forms, so never cache the entire catch-all.
      ...[
        "/tr", "/tr/about", "/tr/about/company", "/tr/partners", "/tr/privacy-policy",
        "/tr/products", "/tr/products/obserian", "/tr/products/pharmeta", "/tr/products/maturytics",
        "/tr/services", "/tr/services/data-cloud-ai", "/tr/services/financial-performance-intelligence",
        "/tr/services/marketing-intelligence", "/tr/insights", "/tr/insights/veri-kalitesi-araclari",
        "/tr/rehberler", "/tr/rehberler/:slug([a-z0-9-]+)",
        "/use-cases", "/tr/use-cases", "/tr/use-cases/:slug([a-z0-9-]+)",
      ].map((source) => ({
        source,
        has: [{ type: "header", key: "accept", value: ".*text/html.*" }],
        missing: [
          { type: "header", key: "rsc" },
          { type: "header", key: "next-router-state-tree" },
          { type: "header", key: "next-router-prefetch" },
          { type: "header", key: "next-action" },
          { type: "header", key: "authorization" },
          { type: "header", key: "next-router-segment-prefetch" },
          { type: "header", key: "purpose", value: "prefetch" },
          { type: "query", key: "_rsc" },
          { type: "query", key: "q" },
          { type: "query", key: "topic" },
          { type: "query", key: "industry" },
          { type: "query", key: "solution" },
          { type: "query", key: "technology" },
          { type: "header", key: "x-ereteam-locale" },
        ],
        headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=900" }],
      })),
      {
        // Site-wide, and safe everywhere: neither restricts scripts, styles,
        // or fonts, so nothing here risks breaking the marketing site's
        // third-party embeds (HubSpot, CookieYes, etc).
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // Clickjacking protection, scoped to the presales tool specifically —
        // both the admin login and the no-login customer survey link take
        // sensitive input (a password, or real business answers) that an
        // attacker could try to capture by iframing the page with an
        // invisible overlay.
        source: "/presales/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          // Report-only, not enforcing: `/presales/*` inherits the root
          // layout's CookieYes + HubSpot embeds, and those load additional
          // sub-resources from hosts not fully enumerated here — flipping
          // this to enforcing without first confirming nothing else gets
          // blocked risks silently breaking cookie consent or the chat
          // widget in production. `'unsafe-inline'` is required because
          // Next's App Router streams hydration data via inline
          // `<script>self.__next_f.push(...)</script>` tags with no
          // nonce wired up — so this doesn't block inline-script XSS
          // payloads, only script tags pointing at a host outside this
          // list, which is still real coverage against the most common
          // injection shape (`<script src="https://attacker...">`).
          // Check the browser console for `report-only` CSP violations
          // for a few days before ever making this the enforcing header.
          {
            key: "Content-Security-Policy-Report-Only",
            value: "script-src 'self' 'unsafe-inline' https://cdn-cookieyes.com https://js-eu1.hs-scripts.com",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
