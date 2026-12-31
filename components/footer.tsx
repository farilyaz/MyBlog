import Icon from "@/components/icons";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mb-4 flex flex-wrap items-center justify-between gap-2 dither-rule pt-8 text-sm max-sm:flex-col max-sm:items-start max-sm:gap-3">
      <div className="max-sm:text-xs">
        <p>© {new Date().getFullYear()} Farzeen Ilyas Zargar</p>
        <p className="mt-1 text-xs text-[var(--muted)]" data-views hidden>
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
