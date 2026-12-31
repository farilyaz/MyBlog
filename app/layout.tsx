import type { Metadata } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { socialImage } from "@/lib/social-image";
import "./globals.css";

const siteUrl = "https://www.fizzy.blog";

// Self-hosted so builds don't depend on Google Fonts. The file is variable (Latin subset).
const sourceSerif = localFont({
  src: "./fonts/source-serif-4-latin.woff2",
  variable: "--font-source-serif",
  weight: "400 700",
  adjustFontFallback: "Times New Roman",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Farzeen's Blog",
    template: "%s | Farzeen's Blog",
  },
  description: "Blogs by Farzeen Ilyas Zargar. Notes, research, and thoughts on various topics.",
  authors: [{ name: "Farzeen Ilyas Zargar", url: siteUrl }],
  creator: "Farzeen Ilyas Zargar",
  publisher: "Farzeen Ilyas Zargar",
  keywords: [
    "blog",
    "fizzy",
    "farzeen",
    "farzeen ilyas",
    "farzeen ilyas zargar",
    "farzeen zargar",
    "fizzy blog",
    "notes",
    "research",
    "fizzy's blog",
    "farzeen's blog",
    "thoughts",
    "articles",
    "startup lessons",
    "indie startup",
    "software developer blog",
    "technology blog",
    "programming blog",
    "ai tools",
    "web development",
    "open source",
    "mumbai startup journey",
    "SuperFlights",
    "Surfers",
    "Nap Inc",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    title: "Farzeen's Blog",
    description: "Blogs by Farzeen Ilyas Zargar. Notes, research, and thoughts on various topics.",
    siteName: "Farzeen's Blog",
    images: [socialImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "Farzeen's Blog",
    description: "Blogs by Farzeen Ilyas Zargar. Notes, research, and thoughts on various topics.",
    images: [socialImage.url],
  },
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
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${sourceSerif.variable} h-full antialiased`}
    >
      <head>
        {/* Apply the saved theme before first paint. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("fizzy-theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}`,
          }}
        />
        <Script
          id="goatcounter"
          data-goatcounter="https://fizzy.goatcounter.com/count"
          src="https://gc.zgo.at/count.js"
          strategy="afterInteractive"
        />
        <Script id="x-pixel-rbeyc" strategy="afterInteractive">
          {`!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);
},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',
a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');
twq('config','rbeyc');`}
        </Script>
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <Script src="/views.js" strategy="afterInteractive" />
        <Analytics />
      </body>
    </html>
  );
}
