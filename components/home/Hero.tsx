import { getStats } from "@/lib/listings";
import { AISearch } from "./AISearch";

export async function Hero() {
  const stats = await getStats();
  const ledger: [string, string][] = [
    [stats ? String(stats.total) : "—", "listings live now"],
    [stats ? String(stats.auctions) : "—", "upcoming auctions"],
    [stats ? String(stats.bankOwned) : "—", "bank-owned homes"],
    [stats ? String(stats.counties) : "—", stats?.counties === 1 ? "Idaho county" : "Idaho counties"],
  ];
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto max-w-page px-4 md:px-10">
        <div className="grid gap-y-8 pt-10 md:grid-cols-12 md:pt-16">
          {/* Headline column */}
          <div className="relative z-10 md:col-span-8">
            <p className="label flex items-center gap-3">
              <span className="h-px w-10 bg-terracotta" />
              Foreclosures · Bank auctions · Open market
            </p>
            <h1 className="display mt-6 text-[15vw] leading-[0.86] md:text-[8.6vw] xl:text-[132px]">
              Find the house
              <br />
              the bank
              <br />
              <em className="font-normal text-terracotta">quietly</em> listed.
            </h1>
          </div>

          {/* Photo column — bleeds right, sits under the headline */}
          <div className="relative md:col-span-4 md:-mr-10 md:mt-6">
            <div className="aspect-[4/5] overflow-hidden md:aspect-[3/4]">
              <img
                src="https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80"
                alt="Courtyard of a bank-owned villa"
                className="img-fill"
              />
            </div>
            <p className="label absolute -bottom-px left-0 bg-cream py-2 pr-4 text-[10px]">
              Fig. 1 — The kind of home that goes to auction on a courthouse step.
            </p>
          </div>
        </div>

        {/* Deck + search, overlapping the photo's bottom edge on desktop */}
        <div className="relative z-10 grid gap-8 pb-14 md:-mt-40 md:grid-cols-12 md:pb-20">
          <div className="min-w-0 md:col-span-7 md:col-start-1">
            <p className="max-w-xl text-lg leading-relaxed md:text-xl">
              Idaho foreclosures are announced in trustee notices, sheriff auction PDFs and county treasurer
              lists that few people read. FOREAI gathers them, alongside bank-owned and open-market homes,
              so you can search the way you&rsquo;d describe it to a friend.
            </p>
            <div className="mt-8">
              <AISearch />
            </div>
          </div>
        </div>

        {/* Ledger of numbers */}
        <dl className="grid grid-cols-2 border-y border-ink md:grid-cols-4">
          {ledger.map(([v, l], i) => (
            <div
              key={l}
              className={`py-5 ${i % 2 ? "pl-4" : "pr-4"} md:px-6 ${i > 0 ? "md:border-l md:border-ink/25" : "md:pl-0"} ${i % 2 ? "border-l border-ink/25" : ""} ${i > 1 ? "border-t border-ink/25 md:border-t-0" : ""}`}
            >
              <dt className="display text-4xl md:text-5xl">{v}</dt>
              <dd className="mt-1 text-sm text-muted">{l}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
