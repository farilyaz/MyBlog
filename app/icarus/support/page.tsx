import type { Metadata } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import styles from "../docs.module.css";

const alagard = localFont({ src: "../alagard.ttf", display: "swap", variable: "--font-alagard" });
const email = "farzeen@nap.cx";

export const metadata: Metadata = {
  title: { absolute: "Support — Icarus" },
  description: "Help, how to play, and contact for Icarus on iPhone.",
  alternates: { canonical: "/icarus/support" },
  icons: { icon: "/icarus/icon.webp", apple: "/icarus/icon.webp" },
};

export default function IcarusSupportPage() {
  return (
    <div className={`${styles.page} ${alagard.variable}`}>
      <main className={styles.content}>
        <Link className={styles.back} href="/icarus">← Icarus</Link>
        <h1 className={styles.title}>Support</h1>
        <p className={styles.sub}>Icarus · a pixel-art sky runner for iPhone</p>

        <div className={styles.card}>
          <p>Found a bug or have an idea? Email <a href={`mailto:${email}`}>{email}</a>. Please include your iPhone model, iOS version and what happened. We aim to reply within a few days.</p>
        </div>

        <h2>How to play</h2>
        <ul>
          <li>Hold anywhere on the screen to rise. Let go to glide down.</li>
          <li>Swipe right to dash. While dashing nothing can hurt you, and it is the only safe way through a shaft of sunlight.</li>
          <li>The bar at the bottom is the wax holding your wings together. The sun, sunlight, arrows, gulls and ruins melt or crack it. It slowly sets again while you fly clean.</li>
          <li>Your score is how far you fly, in metres. Golden feathers and flying high near the sun add more.</li>
          <li>Tap the pause button in the top right for music and sound settings.</li>
        </ul>

        <h2>FAQ</h2>
        <p><b>There is no sound.</b> Check that the silent switch is off, the volume is up, and Music and Sound are on in the pause menu.</p>
        <p><b>Does it need the internet?</b> No. It plays fully offline.</p>
        <p><b>Where is my best score saved?</b> On your device. Deleting the app deletes it.</p>
        <p><b>Can I see the tutorial again?</b> It shows on your first flight only. Reinstalling the app shows it again.</p>

        <footer className={styles.footer}>© 2026 Farzeen Ilyas Zargar · <Link href="/icarus/support">Support</Link> · <Link href="/icarus/privacy">Privacy</Link></footer>
      </main>
    </div>
  );
}
