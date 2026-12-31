import Icon from "@/components/icons";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mb-4 flex flex-wrap items-center justify-between gap-2 dither-rule pt-8 text-sm max-sm:flex-col max-sm:items-start max-sm:gap-3">
      <div className="max-sm:text-xs">
        <p>© {new Date().getFullYear()} Farzeen Ilyas Zargar</p>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted)]" data-views hidden>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-[1em] w-[1em] shrink-0">
            <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
            <circle cx="12" cy="12" r="2.6" />
          </svg>
          <span><span data-views-total>0</span> views overall</span>
          <span aria-hidden="true"> · </span>
          <span data-views-live-wrap hidden><span data-views-live>0</span> <span data-views-live-label>today</span></span>
        </p>
      </div>
      <div className=" items-center gap-3 text-[var(--muted)] sm:flex hidden">
        <Link href="https://x.com/farilyaz" target="_blank" rel="noreferrer" aria-label="X" className="social-icon">
          <Icon name="X" />
        </Link>
        <Link href="https://github.com/farilyaz" target="_blank" rel="noreferrer" aria-label="GitHub" className="social-icon">
          <Icon name="GitHub" />
        </Link>
        <Link href="https://linkedin.com/in/farzeenilya" target="_blank" rel="noreferrer" aria-label="LinkedIn" className="social-icon">
          <Icon name="LinkedIn" />
        </Link>
        <Link href="mailto:farzeenilyaszargar@gmail.com" aria-label="Email" className="social-icon">
          <Icon name="Email" />
        </Link>
      </div>
    </footer>
  );
}
