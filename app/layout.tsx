import type { Metadata } from "next";
import { SessionIdleGuard } from "../components/session-idle-guard";
import { StructuredData, chaufxOrganizationSchema } from "../components/structured-data";
import { siteUrl } from "../lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "ChaufX | Personal Driver Service", template: "%s | ChaufX" },
  description: "Book an approved professional driver to drive your own vehicle with ChaufX.",
  verification: {
    google: "0PH-nAjJKeDhuECn_eAqM1tm0jUIRQeDRkq7cqe5_Hw"
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon.png?v=8", type: "image/png" }
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png?v=8"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <StructuredData data={chaufxOrganizationSchema} />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-TD8M2RCW');`
          }}
        />
        {/*
          Meta Pixel base tag, loaded directly (init only — PageView stays
          with the GTM tag). The booking form fires Meta events with
          window.fbq directly; if fbq only existed via GTM, any GTM delay or
          block silently dropped every conversion event. Init is idempotent
          per pixel ID, so GTM's own init of the same pixel is a no-op.
          Do not add fbq('track') calls here: the page code owns all events.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init', '4691432124421267');`
          }}
        />
      </head>
      <body>
        <SessionIdleGuard />
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-TD8M2RCW"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <noscript>
          <img height="1" width="1" style={{ display: "none" }} src="https://www.facebook.com/tr?id=4691432124421267&ev=PageView&noscript=1" />
        </noscript>
        {children}
      </body>
    </html>
  );
}
