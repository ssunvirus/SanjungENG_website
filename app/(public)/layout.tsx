import Script from "next/script";
import { Suspense } from "react";
import "@/app/globals.css";
import SiteFrame from "@/src/components/layout/SiteFrame";
import NaverAnalytics from "@/src/components/layout/NaverAnalytics";
import PhoneConversionTracking from "@/src/components/layout/PhoneConversionTracking";
import { GoogleAnalytics } from "@next/third-parties/google";
export { metadata } from "@/src/lib/site-layout-metadata";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        {/* Google Tag Manager (existing) */}
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-5HNZ98TP" />
        <script
          id="google-tag-manager-init"
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
            `,
          }}
        />
        {/* MIG Analytics: agency visitor and ad-click analysis */}
        <script
          defer
          src="https://www.mig-analytics.com/one/3f06c443-ae20-4ab2-8bcb-40ded104d6d0.js"
        />
      </head>
      <body
        data-public-site
        className="flex min-h-full min-w-0 flex-col overflow-x-clip bg-[#EFF7FB]"
      >
        <SiteFrame>{children}</SiteFrame>
        {/* Naver Ads: existing phone-click conversion tracking */}
        <PhoneConversionTracking />
        {/* Naver: existing Ads tracking + new Naver Analytics page views */}
        <Suspense fallback={null}>
          <NaverAnalytics />
        </Suspense>
        {/* Google Analytics 4 (existing) */}
        <GoogleAnalytics gaId="G-H64WF985Q8" />
        {/* Google Ads (existing) */}
        <Script id="google-ads-config" strategy="afterInteractive">
          {`
          window.dataLayer = window.dataLayer || [];
          (function () {
            function gtag() { window.dataLayer.push(arguments); }
            gtag('config', 'AW-18414772395');
          })();
        `}
        </Script>
      </body>
    </html>
  );
}
