import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { ArrowRight } from "@/components/ui/Icons";

export const metadata = { title: "Page not found · FOREAI Admin" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col">
      <header className="border-b border-ink bg-ink px-4 py-5 md:px-10">
        <Logo tone="light" />
      </header>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-16 md:px-10">
        <p className="label flex items-center gap-3">
          <span className="h-px w-10 bg-terracotta" />
          Internal · Error 404
        </p>
        <p aria-hidden className="display mt-6 select-none text-[32vw] leading-[0.8] md:text-[200px]">
          4<em className="font-normal text-terracotta">0</em>4
        </p>
        <h1 className="display mt-8 text-4xl leading-[1] md:text-5xl">
          That page isn&rsquo;t in the <em className="text-terracotta">panel</em>.
        </h1>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">
          The link may be old, or the record was deleted. Head back to the dashboard or the listings.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="btn-accent">
            Dashboard <ArrowRight />
          </Link>
          <Link href="/listings" className="btn-line">
            All listings
          </Link>
        </div>
      </div>
    </main>
  );
}
