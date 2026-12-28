import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArrowRight, Search, Sparkle } from "@/components/ui/Icons";

export const metadata: Metadata = { title: "Page not found · FOREAI" };

const links: [string, string][] = [
  ["Upcoming auctions", "/?listingType=defaulted_auction#listings"],
  ["Bank-owned homes", "/?listingType=foreclosure#listings"],
  ["Open market", "/?listingType=open_for_sale#listings"],
  ["Pricing", "/pricing"],
];

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="relative overflow-hidden">
        <div className="mx-auto max-w-page px-4 md:px-10">
          <div className="grid gap-y-10 pb-16 pt-10 md:grid-cols-12 md:pb-28 md:pt-16">
            <div className="relative min-w-0 md:col-span-8">
              <p className="label flex items-center gap-3">
                <span className="h-px w-10 bg-terracotta" />
                Notice · Error 404
              </p>

              <p aria-hidden className="display mt-6 select-none text-[34vw] leading-[0.78] text-ink md:text-[20vw] xl:text-[300px]">
                4<em className="font-normal text-terracotta">0</em>4
              </p>

              <h1 className="display mt-8 text-4xl leading-[0.98] md:text-6xl">
                This lot has been <em className="text-terracotta">withdrawn</em>.
              </h1>
              <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-muted">
                The page you&rsquo;re after was taken down, moved, or never existed. Search the register for what you were
                looking for, or pick up from one of the lists below.
              </p>

              <form action="/" method="get" className="mt-8 flex max-w-xl items-center border border-ink bg-cream focus-within:border-terracotta">
                <Search className="ml-4 h-5 w-5 shrink-0 text-muted" />
                <input
                  name="q"
                  type="search"
                  placeholder="City, county or address"
                  aria-label="Search listings"
                  className="min-w-0 flex-1 bg-transparent px-3 py-3.5 text-[15px] placeholder:text-muted/70 focus:outline-none"
                />
                <button type="submit" className="btn-ink self-stretch rounded-none px-5">
                  Search
                </button>
              </form>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/" className="btn-accent">
                  Back to the register <ArrowRight />
                </Link>
                <Link href="/assistant" className="btn-line">
                  <Sparkle className="h-4 w-4" /> Ask FOREAI
                </Link>
              </div>
            </div>

            {/* Ledger of places to go next */}
            <aside className="md:col-span-3 md:col-start-10 md:self-end">
              <p className="label border-t border-ink pt-3 text-[10px] text-muted">Try instead</p>
              <ul>
                {links.map(([label, href], i) => (
                  <li key={label}>
                    <Link
                      href={href}
                      className="group flex items-baseline gap-4 border-b border-ink/20 py-4 hover:text-terracotta"
                    >
                      <span className="label w-6 text-[10px] text-terracotta">{String(i + 1).padStart(2, "0")}</span>
                      <span className="display flex-1 text-xl">{label}</span>
                      <ArrowRight className="h-4 w-4 -translate-x-1 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
                    </Link>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
