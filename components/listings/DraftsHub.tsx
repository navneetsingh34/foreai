"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { listingsApi, type SourceRow } from "@/lib/listings";
import { PanelLoader } from "../ui/PanelLoader";
import { ArrowRight } from "../ui/Icons";
import { ListingsList } from "./ListingsList";
import { SyncPanel } from "./SyncPanel";

/** Drafts section, level 1: one card per website with the drafts it brought in that nobody has approved yet. */
export function DraftsHub() {
  const [sources, setSources] = useState<SourceRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    listingsApi.sources().then((r) => setSources(r.sources)).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  if (error) return <p className="text-sm text-terracotta">{error}</p>;
  if (!sources) return <PanelLoader />;

  const withDrafts = sources.filter((s) => s.draftCount > 0);
  const total = withDrafts.reduce((n, s) => n + s.draftCount, 0);

  return (
    <div className="max-w-5xl">
      <p className="max-w-2xl text-sm text-muted">
        Listings found by the daily sync wait here, grouped by the website they came from. Nothing appears on the public site until you publish it.
      </p>
      <SyncPanel onFinished={load} />
      {withDrafts.length === 0 ? (
        <div className="mt-8 border border-dashed border-ink/40 bg-paper/50 px-8 py-14">
          <p className="display text-3xl">No drafts waiting.</p>
          <p className="mt-3 text-sm text-muted">New sales found on a source website will show up here after its next daily sync.</p>
        </div>
      ) : (
        <>
          <p className="label mt-8 text-[10px] text-terracotta">{total} draft{total === 1 ? "" : "s"} across {withDrafts.length} website{withDrafts.length === 1 ? "" : "s"}</p>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {withDrafts.map((s) => (
              <Link key={s.id} href={`/drafts/${s.id}`} className="group border border-ink bg-cream p-6 transition-colors hover:bg-paper">
                <p className="label text-[10px] text-muted">{s.category || "Source"}</p>
                <h2 className="display mt-2 text-2xl leading-tight">{s.name}</h2>
                <p className="mt-1 truncate text-sm text-muted">{s.website.replace(/^https?:\/\//, "")}</p>
                <div className="mt-6 flex items-end justify-between border-t border-ink/20 pt-4">
                  <p><span className="display text-4xl">{s.draftCount}</span> <span className="text-sm text-muted">draft{s.draftCount === 1 ? "" : "s"} to review</span></p>
                  <span className="label flex items-center gap-2 text-[10px] text-terracotta">Open <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" /></span>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Drafts section, level 2: every draft from one website, with the usual publish / edit actions. */
export function SourceDrafts({ sourceId }: { sourceId: string }) {
  const [source, setSource] = useState<SourceRow | null | undefined>(undefined);
  useEffect(() => {
    listingsApi.sources().then((r) => setSource(r.sources.find((s) => s.id === sourceId) ?? null)).catch(() => setSource(null));
  }, [sourceId]);

  if (source === undefined) return <PanelLoader />;
  if (source === null) return <p className="text-sm text-terracotta">That website isn't in the source list.</p>;
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <Link href="/drafts" className="text-muted underline decoration-terracotta underline-offset-4 hover:text-ink">← All websites</Link>
        <a href={source.website} target="_blank" rel="noreferrer" className="text-muted underline underline-offset-4 hover:text-ink">{source.website.replace(/^https?:\/\//, "")}</a>
      </div>
      <ListingsList preset={{ sourceId, published: "false" }} />
    </div>
  );
}
