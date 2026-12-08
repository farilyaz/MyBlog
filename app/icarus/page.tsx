import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import localFont from "next/font/local";
import styles from "./icarus.module.css";

const alagard = localFont({ src: "./alagard.ttf", display: "swap", variable: "--font-alagard" });

const appStoreUrl = process.env.NEXT_PUBLIC_ICARUS_APP_STORE_URL;
const description = "Fly on wings of feathers and wax through a hand-painted sky of floating ruins. Hold to rise, let go to glide, swipe to dash through sunlight. Free on iPhone.";

export const metadata: Metadata = {
  title: { absolute: "Icarus — Fly high. Not too high." },
  description,
  applicationName: "Icarus",
  alternates: { canonical: "/icarus" },
  icons: { icon: "/icarus/icon.webp", apple: "/icarus/icon.webp" },
  openGraph: { title: "Icarus — Fly high. Not too high.", description, url: "/icarus", siteName: "Icarus", type: "website", images: [{ url: "/icarus/title.webp", width: 1672, height: 941, alt: "Icarus falling through a golden sky of ruins" }] },
  twitter: { card: "summary_large_image", title: "Icarus — Fly high. Not too high.", description, images: ["/icarus/title.webp"] },
};
export const viewport: Viewport = { themeColor: "#0f1220" };

export default function IcarusPage() {
  return (
    <div className={`${styles.page} ${alagard.variable}`}>
      <Image className={styles.background} src="/icarus/title.webp" alt="" fill priority sizes="100vw" aria-hidden="true" />
      <div className={styles.shade} aria-hidden="true" />
      <main className={styles.content}>
        <div>
          <h1 className={styles.title}>Icarus</h1>
          <p className={styles.tagline}>Fly high. Not too high.</p>
        </div>
        <div className={styles.bottom}>
          <p className={styles.description}>Escape the tower on wings of feathers and wax. Hold to rise, let go to glide, and swipe to dash through shafts of sunlight. The closer to the sun, the higher the score.</p>
          {appStoreUrl ? (
            <a className={styles.download} href={appStoreUrl} target="_blank" rel="noopener noreferrer" aria-label="Download Icarus on the App Store"><Image src="/bet/apple.svg" width={25} height={31} alt="" aria-hidden="true" /><span><small>Download on the</small><strong>App Store</strong></span></a>
          ) : (
            <div className={styles.download} role="status"><Image src="/bet/apple.svg" width={25} height={31} alt="" aria-hidden="true" /><span><small>Coming soon to the</small><strong>App Store</strong></span></div>
          )}
          <p className={styles.note}>Free · iPhone · <Link href="/icarus/support">Support</Link> · <Link href="/icarus/privacy">Privacy</Link></p>
        </div>
      </main>
    </div>
  );
}
