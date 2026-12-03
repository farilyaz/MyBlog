import Link from "next/link";
import PageScene from "@/components/page-scene";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Page not found",
  robots: {
    index: false,
    follow: false,
  },
};

export default function NotFound() {
  return (
    <main className="page">
      <PageScene shot="wheel" />
      <div className="page-body pb-16">
      <p className="text-sm text-[var(--muted)]">404</p>
      <h1 className="font-title mt-2 text-3xl">Not found</h1>
      <Link href="/" className="mt-6 inline-block text-sm underline">
        Back to Home
      </Link>
      </div>
    </main>
  );
}
