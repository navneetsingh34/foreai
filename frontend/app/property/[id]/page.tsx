import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Gallery } from "@/components/property/Gallery";
import { DocumentsList } from "@/components/property/DocumentsList";
import { AskAIPanel } from "@/components/ai-search/AskAIPanel";
import { SaveButton } from "@/components/saved/SaveButton";
import { PropertyCard } from "@/components/property/PropertyCard";
import { SaleLabel, SectionKicker, StatusText } from "@/components/ui/Labels";
import { ArrowUpRight } from "@/components/ui/Icons";
import {
  bedsBaths,
  formatDate,
  formatSale,
  formatSqft,
  formatUSD,
  getListing,
  LISTING_TYPE_LABELS,
  PARTY_ROLE_LABELS,
  place,
  price,
  PROPERTY_TYPE_LABELS,
  SALE_TYPE_LABELS,
  searchListings,
  title,
} from "@/lib/listings";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const l = await getListing((await params).id);
  return l ? { title: `${title(l)}, ${l.city ?? l.county} · FOREAI`, description: l.summary ?? undefined } : { title: "Listing not found · FOREAI" };
}

const money = (v: number | null) => (v === null ? null : formatUSD(v));

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const l = await getListing(id);
  if (!l) notFound();

  const p = l.property;
  const pr = price(l);
  const sale = formatSale(l.saleDate, l.saleTime, l.saleTz);
  const auction = l.listingType === "defaulted_auction";

  const facts: [string, string][] = (
    [
      ["Listed as", SALE_TYPE_LABELS[l.saleType]],
      ["Beds / baths", bedsBaths(l)],
      ["Living area", formatSqft(p.sqft)],
      ["Lot", p.lotAcres !== null ? `${p.lotAcres} acres` : null],
      ["Year built", p.yearBuilt ? String(p.yearBuilt) : null],
      ["Type", p.propertyType ? PROPERTY_TYPE_LABELS[p.propertyType] : null],
      ["Occupancy", p.occupancy !== "unknown" ? (p.occupancy === "vacant" ? "Vacant" : "Occupied") : null],
      ["Assessed value", p.assessedValue !== null ? `${formatUSD(p.assessedValue)}${p.assessedYear ? ` (${p.assessedYear})` : ""}` : null],
    ] as [string, string | null][]
  ).filter((f): f is [string, string] => !!f[1]);

  // Listing and legal details: only rows the source actually gave.
  const saleRows = (
    [
      [auction ? "Auction date" : "Date", sale],
      ["Location", l.sale.saleLocation],
      ["Format", l.sale.auctionFormat === "in_person" ? "In person" : l.sale.auctionFormat === "online" ? "Online" : null],
      [auction ? "Starting price" : "List price", pr.text + (auction && l.openingBidNote && !pr.known ? ` (source: ${l.openingBidNote})` : "")],
      ["Reserve", money(l.sale.reservePrice)],
      ["Auction fee", l.sale.buyerPremium],
      ["Payment terms", l.sale.paymentTerms],
      ["Financing", l.sale.financingAvailable === null ? null : l.sale.financingAvailable ? "Available" : "Not available"],
      ["Redemption period", l.sale.redemptionPeriod],
    ] as [string, string | null][]
  ).filter((r): r is [string, string] => !!r[1]);

  const legalRows = (
    [
      ["Trustee file no.", l.legal.fileNumber],
      ["Court case", l.legal.caseNumber],
      ["Sheriff case", l.legal.sheriffCaseNumber],
      ["Court", l.legal.court],
      ["Notice of default", formatDate(l.legal.nodRecordedDate)],
      ["Deed of trust", formatDate(l.legal.deedOfTrustDate)],
      ["Amount owing", l.legal.amountOwing !== null ? `${formatUSD(l.legal.amountOwing)}${l.legal.amountOwingAsOf ? ` as of ${formatDate(l.legal.amountOwingAsOf)}` : ""}` : null],
      ["Judgment", money(l.legal.judgmentAmount)],
      ["Loan type", l.legal.loanType],
      ["Parcel", p.parcelNumber],
      ...l.parties.map((x) => [PARTY_ROLE_LABELS[x.role] ?? x.role, x.name] as [string, string]),
    ] as [string, string | null][]
  ).filter((r): r is [string, string] => !!r[1]);

  const similar = ((await searchListings({ listingType: l.listingType, pageSize: "4" }))?.items ?? []).filter((x) => x.id !== l.id).slice(0, 3);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-page px-4 md:px-10">
        <nav className="label flex flex-wrap gap-2 py-5 text-[10px] text-muted">
          <Link href="/" className="hover:text-ink">Home</Link> /
          <Link href={`/?listingType=${l.listingType}#listings`} className="hover:text-ink">{LISTING_TYPE_LABELS[l.listingType]}</Link> /
          <span className="text-ink">{l.city ?? `${l.county} County`}</span>
        </nav>

        {l.status === "sold" && (
          <p className="mb-4 border border-terracotta bg-terracotta/10 px-4 py-3 text-sm">
            <span className="label mr-3 text-terracotta">Sold</span>
            This property has been sold and is no longer available. It stays here for your records.{" "}
            <Link href="/listings" className="underline">Browse available properties</Link>
          </p>
        )}
        <Gallery photos={l.photos} title={title(l)} county={l.county} />

        <div className="relative z-10 grid gap-8 md:-mt-28 md:grid-cols-12">
          <div className="-mt-10 mr-4 border border-ink bg-cream p-6 md:col-span-8 md:mr-0 md:mt-0 md:p-10">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <SaleLabel type={l.listingType} />
              <span className="h-3 w-px bg-ink/30" />
              <StatusText status={l.status} />
            </div>
            <h1 className="display mt-4 text-4xl leading-[0.98] md:text-[68px]">{title(l)}</h1>
            <p className="mt-4 text-lg text-muted">
              {place(l)}
              {p.zip ? `, ID ${p.zip}` : ", Idaho"}
            </p>
          </div>

          <div className="md:col-span-4 md:self-end md:pt-36">
            <p className="label text-muted">{pr.label}</p>
            <p className={`display leading-none ${pr.known ? "text-6xl md:text-7xl" : "text-4xl italic text-muted"}`}>{pr.text}</p>
            {pr.known && p.sqft && !auction && (
              <p className="mt-2 text-sm text-muted">≈ {formatUSD(Math.round((l.listPrice ?? 0) / p.sqft))} / sq ft</p>
            )}
            {sale && (
              <p className="mt-4 border-l-2 border-terracotta pl-3 text-sm">
                <span className="label block text-[10px] text-terracotta">{SALE_TYPE_LABELS[l.saleType]}</span>
                {sale}
              </p>
            )}
            <a href={l.source.url} target="_blank" rel="noopener noreferrer" className="btn-accent mt-6 w-full">
              View original listing <ArrowUpRight />
            </a>
            {l.status !== "sold" && <SaveButton listingId={l.id} title={title(l)} variant="full" className="mt-3 w-full" />}
            <p className="mt-3 text-xs leading-relaxed text-muted">
              FOREAI gathers this listing from another website. For anything about it, use the original listing.
            </p>
          </div>
        </div>

        {facts.length > 0 && (
          <dl className="mt-14 grid grid-cols-2 border-y border-ink md:grid-cols-4 lg:grid-cols-8">
            {facts.map(([k, v]) => (
              <div key={k} className="border-b border-ink/15 py-5 pr-4 lg:border-b-0">
                <dt className="label text-[10px] text-muted">{k}</dt>
                <dd className="display mt-1 text-xl leading-tight">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="grid gap-14 py-16 md:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] md:gap-10">
          <div className="space-y-16">
            {p.description && (
              <section>
                <SectionKicker n="I.">The property</SectionKicker>
                <div className="mt-6 space-y-5 text-[17px] leading-[1.75]">
                  {p.description.split(/\n{2,}/).map((para, i) => (
                    <p
                      key={i}
                      className={
                        i === 0
                          ? "first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:font-display first-letter:text-7xl first-letter:leading-[0.8] first-letter:text-terracotta"
                          : ""
                      }
                    >
                      {para}
                    </p>
                  ))}
                </div>
              </section>
            )}

            <section>
              <SectionKicker n={p.description ? "II." : "I."}>{auction ? "Auction details" : "Listing details"}</SectionKicker>
              <Rows rows={saleRows} />
            </section>

            {legalRows.length > 0 && (
              <section>
                <SectionKicker n={p.description ? "III." : "II."}>From the notice</SectionKicker>
                <Rows rows={legalRows} />
                {p.legalDescription && (
                  <p className="mt-4 text-sm leading-relaxed">
                    <span className="label mr-2 text-[10px] text-muted">Legal description</span>
                    {p.legalDescription}
                  </p>
                )}
              </section>
            )}

            <section>
              <SectionKicker n="§">Documents</SectionKicker>
              <p className="mb-6 mt-4 text-sm text-muted">Original filings for this listing, shown for reference. Check them against the original source.</p>
              <DocumentsList docs={l.documents} />
              <p className="mt-6 text-xs text-muted">
                Source:{" "}
                <a href={l.source.url} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-ink">
                  {l.source.name}
                </a>{" "}
                · last checked by our team {formatDate(l.lastVerifiedAt.slice(0, 10))}. Dates and terms can change; confirm
                everything with the original source.
              </p>
            </section>
          </div>

          <aside className="space-y-8">
            <div className="md:sticky md:top-24 md:space-y-8">
              <AskAIPanel listingId={l.id} title={title(l)} documentCount={l.documents.length} />
            </div>
          </aside>
        </div>

        {similar.length > 0 && (
          <section className="border-t border-ink py-16">
            <h2 className="display text-4xl">More {LISTING_TYPE_LABELS[l.listingType].toLowerCase()} listings</h2>
            <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
              {similar.map((s) => (
                <PropertyCard key={s.id} p={s} />
              ))}
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-6 border-t border-ink/25">
      {rows.map(([k, v], i) => (
        <div key={`${k}-${i}`} className="grid grid-cols-[150px_minmax(0,1fr)] gap-4 border-b border-ink/15 py-3 text-[15px] sm:grid-cols-[200px_minmax(0,1fr)]">
          <dt className="text-muted">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
