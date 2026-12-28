"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatSale, listingsApi, STATUS_LABELS, type ListingRow, type SourceRow } from "@/lib/listings";
import { PanelLoader } from "../ui/PanelLoader";

type Data = { live: number; drafts: number; recheck: number; sources: SourceRow[]; upcoming: ListingRow[] };

/** Live numbers straight from the database; nothing on this page is sample data. */
export function Dashboard() {
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    Promise.all([
      listingsApi.list({ published: "true" }),
      listingsApi.list({ published: "false" }),
      listingsApi.list({ flag: "needs_recheck" }),
      listingsApi.list({ published: "true", status: "active", saleFrom: today }),
      listingsApi.sources(),
    ])
      .then(([live, drafts, recheck, upcoming, sources]) =>
        setD({
          live: live.total,
          drafts: drafts.total,
          recheck: recheck.total,
          sources: sources.sources,
          upcoming: [...upcoming.items].sort((a, b) => (a.saleDate ?? "9").localeCompare(b.saleDate ?? "9")).slice(0, 8),
        }),
      )
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="text-sm text-terracotta">{error}</p>;
  if (!d) return <PanelLoader />;

  const tiles = [
    { label: "Live on the website", value: d.live, href: "/listings" },
    { label: "Drafts to review", value: d.drafts, href: "/drafts", accent: d.drafts > 0 },
    { label: "Need re-checking", value: d.recheck, href: "/listings" },
  ];

  return (
    <div className="max-w-6xl space-y-10">
      <div className="grid gap-4 md:grid-cols-3">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className={`border p-6 hover:bg-paper ${t.accent ? "border-terracotta" : "border-ink"}`}>
            <p className="label text-[10px] text-muted">{t.label}</p>
            <p className={`display mt-3 text-5xl ${t.accent ? "text-terracotta" : ""}`}>{t.value}</p>
          </Link>
        ))}
      </div>

      <section>
        <h2 className="label mb-3 text-[11px] text-terracotta">Next sales on the website</h2>
        {d.upcoming.length === 0 ? (
          <p className="border border-dashed border-ink/40 px-6 py-8 text-sm text-muted">No upcoming sales on live listings.</p>
        ) : (
          <div className="border border-ink">
            {d.upcoming.map((l) => (
              <Link key={l.id} href={`/listings/${l.id}`} className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/15 px-4 py-3 text-sm last:border-b-0 hover:bg-paper">
                <span><strong className="font-medium">{l.address ?? "Address not given"}</strong>, {l.city ?? l.county.name}</span>
                <span className="text-muted">{formatSale(l.saleDate, l.saleTime, l.saleTz) ?? "No date"} · {STATUS_LABELS[l.status]}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="label mb-3 text-[11px] text-terracotta">Sources</h2>
        <div className="border border-ink">
          {d.sources.filter((s) => s.listingCount > 0).map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/15 px-4 py-3 text-sm last:border-b-0">
              <span>{s.name}</span>
              <span className="text-muted">
                {s.listingCount} listing{s.listingCount === 1 ? "" : "s"}
                {s.draftCount > 0 && <> · <Link href={`/drafts/${s.id}`} className="text-terracotta underline underline-offset-4">{s.draftCount} draft{s.draftCount === 1 ? "" : "s"}</Link></>}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
