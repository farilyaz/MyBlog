import Image from "next/image";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mb-4 flex flex-wrap items-center justify-between gap-2 dither-rule pt-8 text-sm max-sm:flex-col max-sm:items-start max-sm:gap-3">
      <p className="max-sm:text-xs">© {new Date().getFullYear()} Farzeen Ilyas Zargar</p>
      <div className=" items-center gap-3 text-[var(--muted)] sm:flex hidden">
        <Link href="https://x.com/farilyaz" target="_blank" rel="noreferrer" aria-label="X" className="social-icon">
          <Image src="/x.webp" alt="X" width={24} height={24} />
        </Link>
        <Link href="https://github.com/farilyaz" target="_blank" rel="noreferrer" aria-label="GitHub" className="social-icon">
          <Image src="/github.webp" alt="GitHub" width={24} height={24} />
        </Link>
        <Link href="https://linkedin.com/in/farzeenilya" target="_blank" rel="noreferrer" aria-label="LinkedIn" className="social-icon">
          <Image src="/linkedin.webp" alt="LinkedIn" width={24} height={24} />
        </Link>
        <Link href="mailto:farzeenilyaszargar@gmail.com" aria-label="Email" className="social-icon">
          <Image src="/email.webp" alt="Email" width={24} height={24} />
        </Link>
      </div>
    </footer>
  );
}
