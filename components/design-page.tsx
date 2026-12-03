import Link from "next/link";
import DesignFrame from "@/components/design-frame";
import { designs, type Design } from "@/lib/designs";

export default function DesignPage({ design }: { design: Design }) {
  const next = designs[(designs.indexOf(design) + 1) % designs.length];
  const link = "pointer-events-auto rounded-sm py-2 hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

  return (
    <main className="fixed inset-0 overflow-hidden bg-[#07080c] text-[#f3efe7]">
      <DesignFrame key={design.slug} slug={design.slug} title={design.title} />
      <div className="pointer-events-none absolute inset-x-0 top-0 p-5">
        <Link href="/" className={`${link} inline-block text-2xl font-semibold leading-none tracking-tight`}>fizzy</Link>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div>
          <h1 className="text-lg font-medium leading-6">{design.title}</h1>
          <p className="text-sm leading-6 text-[#b9b8c0]">{design.hint}</p>
        </div>
        {next !== design ? <Link href={`/${next.slug}`} prefetch={false} className={`${link} shrink-0 text-sm`}>Next: {next.title}</Link> : null}
      </div>
    </main>
  );
}
