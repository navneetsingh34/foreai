import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { FilterBar } from "@/components/home/FilterBar";
import { AiSearchBox } from "@/components/ai-search/AiSearchBox";
import { UnderstoodAs } from "@/components/ai-search/UnderstoodAs";
import { PropertyCard } from "@/components/property/PropertyCard";
import { searchListings, type ListingSearch } from "@/lib/listings";

export const metadata: Metadata = { title: "All listings · FOREAI" };

const KEYS = ["listingType", "saleType", "propertyType", "q", "places", "minBeds", "maxBeds", "minBaths", "maxBaths", "minPrice", "maxPrice", "minSqft", "minLotAcres", "saleFrom", "saleTo", "sort", "page"] as const;

export default async function ListingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const search: ListingSearch = {};
  for (const k of KEYS) {
    const v = sp[k];
    if (typeof v === "string" && v) search[k] = v.slice(0, 100);
  }
  const ai = typeof sp.ai === "string" ? sp.ai.slice(0, 500) : "";
  const skip = typeof sp.skip === "string" ? sp.skip.slice(0, 200) : "";

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-page px-4 py-10 md:px-10 md:py-16">
        <h1 className="display text-5xl leading-[0.95] md:text-7xl">
          All <em className="text-terracotta">listings</em>
        </h1>
        <p className="mt-4 max-w-2xl text-muted">
          Every listing gathered from different websites and public notices, newest first. Search in plain words, or use the filters.
        </p>

        <div className="mt-8">
          <AiSearchBox key={ai} initial={ai} />
        </div>
        {ai && <UnderstoodAs search={search} ai={ai} skip={skip} none={sp.none === "1"} why={typeof sp.why === "string" ? sp.why : ""} />}
        <p className="label my-4 text-center text-muted">or search and filter</p>

        {/* Searching and applying filters land here (#results); the sticky header is about 73px tall. */}
        <div id="results" className="scroll-mt-24">
          <Suspense key={JSON.stringify([search, ai])} fallback={<ResultsSkeleton />}>
            <Results search={search} ai={ai} skip={skip} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

async function Results({ search, ai, skip }: { search: ListingSearch; ai: string; skip: string }) {
  // Newest first unless the visitor picks another order.
  const data = await searchListings({ ...search, sort: search.sort || "newest", pageSize: "24" });
  const items = data?.items ?? [];
  const pages = data ? Math.ceil(data.total / data.pageSize) : 0;
  const filtered = Object.entries(search).some(([k, v]) => v && k !== "page");
  const pageHref = (n: number) => {
    const qs = new URLSearchParams(Object.entries({ ...search, ai, skip, page: String(n) }).filter(([, v]) => v) as [string, string][]);
    return `/listings?${qs}#results`;
  };

  return (
    <>
      <FilterBar search={search} total={data?.total ?? null} basePath="/listings" defaultSort="newest" />

      {!data && (
        <p className="mt-14 border-l-2 border-terracotta pl-4 text-muted">Listings are unavailable right now. Please try again in a few minutes.</p>
      )}

      {data && items.length === 0 && (
        <div className="mt-14 border border-dashed border-ink/40 px-6 py-14 text-center">
          <p className="display text-3xl">{filtered ? "Nothing matches those filters." : "No listings yet."}</p>
          {filtered && (
            <p className="mt-2">
              <Link href="/listings#results" className="text-ink underline decoration-terracotta underline-offset-4">
                Clear the filters
              </Link>
            </p>
          )}
        </div>
      )}

      {items.length > 0 && data && (
        <div className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p, i) => (
            <PropertyCard key={p.id} p={p} index={(data.page - 1) * data.pageSize + i + 1} />
          ))}
        </div>
      )}

      {pages > 1 && data && (
        <nav className="mt-12 flex items-center justify-between border-t border-ink pt-4 text-sm">
          {data.page > 1 ? (
            <Link href={pageHref(data.page - 1)} className="label hover:text-terracotta">
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="label text-muted">
            Page {data.page} of {pages}
          </span>
          {data.page < pages ? (
            <Link href={pageHref(data.page + 1)} className="label hover:text-terracotta">
              Next →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

/** Placeholder shaped like the filter bar and the card grid while results load. */
function ResultsSkeleton() {
  return (
    <div role="status" aria-label="Loading listings" className="animate-pulse">
      <div className="h-[130px] border border-ink/20 bg-ink/[0.06]" />
      <div className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i}>
            <div className="aspect-[4/3] bg-ink/[0.08]" />
            <div className="mt-3 h-4 w-1/3 bg-ink/[0.08]" />
            <div className="mt-4 h-7 w-4/5 bg-ink/[0.08]" />
            <div className="mt-3 h-4 w-2/3 bg-ink/[0.06]" />
          </div>
        ))}
      </div>
    </div>
  );
}
