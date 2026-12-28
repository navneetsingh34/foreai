"use client";

import { PanelLoader } from "../ui/PanelLoader";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  formatMoney,
  formatSale,
  LISTING_TYPE_LABELS,
  listingsApi,
  OCCUPANCY_LABELS,
  photoUrl,
  PROPERTY_TYPE_LABELS,
  SALE_TYPE_LABELS,
  STATUS_LABELS,
  type PropertyPage,
} from "@/lib/listings";
import { Plus } from "../ui/Icons";

const fmtDate = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Spec 9.3: the property's facts, photos and a timeline of all its listings. */
export function PropertyView({ id }: { id: string }) {
  const [data, setData] = useState<PropertyPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listingsApi
      .property(id)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [id]);

  if (error) return <p className="border-l-2 border-terracotta pl-3 text-sm text-terracotta">{error}</p>;
  if (!data) return <PanelLoader />;
  const p = data.property;

  const facts: [string, React.ReactNode][] = [
    ["County", `${p.county.name} (${p.county.defaultTz === "America/Boise" ? "MT" : "PT"})`],
    ["Parcel", p.parcelNumber ?? "—"],
    ["Type", p.propertyType ? PROPERTY_TYPE_LABELS[p.propertyType as keyof typeof PROPERTY_TYPE_LABELS] : "—"],
    ["Beds / baths", `${p.beds ?? "—"} / ${p.baths ?? "—"}`],
    ["Living area", p.sqft ? `${p.sqft.toLocaleString("en-US")} sq ft` : "—"],
    ["Lot", p.lotAcres !== null ? `${p.lotAcres} acres` : "—"],
    ["Year built", p.yearBuilt ?? "—"],
    ["Assessed", p.assessedValue !== null ? `${formatMoney(p.assessedValue)}${p.assessedYear ? ` (${p.assessedYear})` : ""}` : "—"],
    ["Occupancy", OCCUPANCY_LABELS[(p.occupancy ?? "unknown") as keyof typeof OCCUPANCY_LABELS]],
    ["Owner of record", p.ownerOfRecord ? <span>{p.ownerOfRecord} <span className="text-xs text-muted">(admin-only)</span></span> : "—"],
  ];

  return (
    <div className="grid max-w-6xl gap-10 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-10">
        <section>
          <h2 className="display text-3xl">{p.addressStreet ?? "No street address"}</h2>
          <p className="text-muted">
            {[p.city, p.state, p.zip].filter(Boolean).join(", ") || "No city or ZIP yet"}
          </p>
          {data.photos.length > 0 ? (
            <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
              {data.photos.map((ph, i) => (
                <figure key={ph.id} className="shrink-0">
                  <img src={photoUrl(ph.id)} alt={ph.caption ?? ""} className={`${i === 0 ? "h-56 w-80" : "h-56 w-56"} bg-paper object-cover`} />
                  {ph.caption && <figcaption className="mt-1 max-w-56 truncate text-xs text-muted">{ph.caption}</figcaption>}
                </figure>
              ))}
            </div>
          ) : (
            <p className="mt-4 border border-dashed border-ink/30 px-4 py-6 text-sm text-muted">No photos yet. Add them from any of this property’s listings.</p>
          )}
        </section>

        <section>
          <h2 className="display border-b border-ink pb-3 text-2xl">Facts</h2>
          <dl className="grid gap-x-8 sm:grid-cols-2">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-ink/15 py-2.5 text-sm">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right">{v}</dd>
              </div>
            ))}
          </dl>
          {p.legalDescription && (
            <p className="mt-4 text-sm">
              <span className="label mr-2 text-[10px] text-muted">Legal description</span>
              {p.legalDescription}
            </p>
          )}
          {p.description && <p className="mt-4 whitespace-pre-line text-sm">{p.description}</p>}
        </section>
      </div>

      <aside>
        <div className="flex items-baseline justify-between border-b border-ink pb-3">
          <h2 className="display text-2xl">Timeline</h2>
          <span className="label text-[10px] text-muted">{data.listings.length} listing{data.listings.length === 1 ? "" : "s"}</span>
        </div>
        {data.listings.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No listings yet.</p>
        ) : (
          <ol className="relative mt-5 space-y-6 border-l border-ink/30 pl-6">
            {data.listings.map((l) => (
              <li key={l.id} className="relative">
                <span className={`absolute -left-[29px] top-1.5 h-2.5 w-2.5 border border-ink ${l.status === "active" ? "bg-terracotta" : "bg-cream"}`} />
                {l.nodRecordedDate && <p className="text-xs text-muted">Notice of default · {fmtDate(l.nodRecordedDate)}</p>}
                <Link href={`/listings/${l.id}`} className="font-display text-lg hover:text-terracotta">
                  {SALE_TYPE_LABELS[l.saleType]}
                </Link>
                <p className="text-sm">
                  {l.saleDate ? formatSale(l.saleDate, l.saleTime, l.saleTz) : LISTING_TYPE_LABELS[l.listingType]}
                </p>
                <p className="mt-1 text-xs text-muted">
                  <span className={l.status === "active" ? "text-ink" : ""}>{STATUS_LABELS[l.status]}</span>
                  {l.sourceStatusRaw && ` · “${l.sourceStatusRaw}”`}
                  {l.finalSalePrice !== null && ` · sold for ${formatMoney(l.finalSalePrice)}`}
                  {l.listPrice !== null && ` · listed at ${formatMoney(l.listPrice)}`}
                  {` · ${l.published ? "Live" : "Draft"} · ${l.source}`}
                </p>
              </li>
            ))}
          </ol>
        )}
        <Link href={`/listings/new?propertyId=${p.id}`} className="btn-accent mt-8 w-full">
          <Plus /> Add listing to this property
        </Link>
      </aside>
    </div>
  );
}
