import Link from "next/link";
import { searchListings, type ListingSearch } from "@/lib/listings";
import { PropertyCard } from "../property/PropertyCard";
import { FilterBar } from "./FilterBar";
import { SectionKicker } from "../ui/Labels";

/**
 * Editorial, non-uniform listing layout:
 * 1 feature → 3 standard (staggered) → 1 wide + 1 tall → remaining as a register.
 * Sections drop out naturally when there are fewer listings.
 */
export async function Listings({ search }: { search: ListingSearch }) {
  const data = await searchListings({ ...search, pageSize: "24" });
  const items = data?.items ?? [];
  const [feature, a, b, c, wide, tall, ...rest] = items;
  const offset = data ? (data.page - 1) * data.pageSize : 0;
  const pages = data ? Math.ceil(data.total / data.pageSize) : 0;
  const pageHref = (n: number) => {
    const qs = new URLSearchParams(Object.entries({ ...search, page: String(n) }).filter(([, v]) => v) as [string, string][]);
    return `/?${qs}#listings`;
  };
  const filtered = Object.values(search).some(Boolean);

  return (
    <section id="listings" className="mx-auto max-w-page px-4 py-16 md:px-10 md:py-24">
      <SectionKicker n="§ 01">The Listings</SectionKicker>
      <div className="mt-6 grid gap-6 md:grid-cols-12 md:items-end">
        <h2 className="display text-5xl leading-[0.95] md:col-span-7 md:text-7xl">
          This week on <em className="text-terracotta">the register</em>.
        </h2>
        <p className="text-muted md:col-span-4 md:col-start-9">
          Trustee auctions, sheriff auctions, tax deed auctions and bank-owned homes across Idaho, gathered from different
          websites and public notices. Each one links back to its original listing.
        </p>
      </div>

      <div className="mt-10">
        <FilterBar search={search} total={data?.total ?? null} submitTo="/listings" />
      </div>

      {!data && (
        <p className="mt-14 border-l-2 border-terracotta pl-4 text-muted">
          Listings are unavailable right now. Please try again in a few minutes.
        </p>
      )}

      {data && items.length === 0 && (
        <div className="mt-14 border border-dashed border-ink/40 px-6 py-14 text-center">
          <p className="display text-3xl">{filtered ? "Nothing matches those filters." : "The first listings are on their way."}</p>
          <p className="mt-2 text-muted">
            {filtered ? (
              <Link href="/#listings" className="text-ink underline decoration-terracotta underline-offset-4">
                Clear the filters
              </Link>
            ) : (
              "Our team is reviewing this week’s Idaho notices. Check back soon."
            )}
          </p>
        </div>
      )}

      {feature && (
        <div className="mt-14">
          <PropertyCard p={feature} variant="feature" index={offset + 1} />
        </div>
      )}

      {a && (
        <div className="mt-20 grid gap-12 md:grid-cols-3 md:gap-8">
          <PropertyCard p={a} index={offset + 2} />
          {b && (
            <div className="md:mt-24">
              <PropertyCard p={b} variant="tall" index={offset + 3} />
            </div>
          )}
          {c && (
            <div className="md:mt-10">
              <PropertyCard p={c} index={offset + 4} />
            </div>
          )}
        </div>
      )}

      {wide && (
        <div className="mt-20 grid gap-12 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-8">
            <PropertyCard p={wide} variant="wide" index={offset + 5} />
          </div>
          <div className="md:col-span-4">
            <blockquote className="mb-10 border-l-2 border-terracotta pl-5">
              <p className="display text-2xl italic leading-snug">
                &ldquo;A trustee auction notice runs three or four weeks before the auction date. That&rsquo;s your window.&rdquo;
              </p>
              <footer className="label mt-3 text-[10px] text-muted">— The FOREAI desk</footer>
            </blockquote>
            {tall && <PropertyCard p={tall} variant="tall" index={offset + 6} />}
          </div>
        </div>
      )}

      {rest.length > 0 && (
        <div className="mt-20">
          <div className="flex items-baseline justify-between border-b border-ink pb-3">
            <h3 className="display text-3xl">Also on the register</h3>
          </div>
          <div className="hidden grid-cols-[40px_96px_1.6fr_1fr_0.8fr_0.8fr_24px] gap-6 py-2 pr-12 md:grid">
            {["No.", "", "Property", "Location", "Date / size", "Price", ""].map((h, i) => (
              <span key={i} className="label text-[10px] text-muted">
                {h}
              </span>
            ))}
          </div>
          {rest.map((p, i) => (
            <PropertyCard key={p.id} p={p} variant="row" index={offset + i + 7} />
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
    </section>
  );
}
