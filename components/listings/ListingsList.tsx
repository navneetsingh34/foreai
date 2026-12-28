"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAdminUser } from "../admin/AdminSession";
import { PanelLoader } from "../ui/PanelLoader";
import { ChevronDown, Search } from "../ui/Icons";
import { Select, optionsFrom } from "../admin/Select";
import {
  BADGE_LABELS,
  formatMoney,
  formatSale,
  LISTING_TYPE_LABELS,
  listingsApi,
  photoUrl,
  SALE_TYPE_LABELS,
  STATUS_LABELS,
  type ListingFilters,
  type ListingRow,
  type ListingStatus,
  type Lookups,
} from "@/lib/listings";

const STATUS_STYLES: Record<ListingStatus, string> = {
  active: "border-ink text-ink",
  on_hold: "border-terracotta text-terracotta",
  under_offer: "border-ink bg-ink text-cream",
  sold: "border-muted/50 text-muted",
  withdrawn: "border-muted/50 text-muted line-through",
};

const sinceDays = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);

/** `preset` locks the list to one source's drafts (the Drafts section); otherwise it is the full listings table. */
export function ListingsList({ preset }: { preset?: { sourceId: string; published: string } } = {}) {
  const router = useRouter();
  const user = useAdminUser();
  const canPublish = user?.staffRole === "admin" || user?.staffRole === "reviewer";
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [filters, setFilters] = useState<ListingFilters>({});
  const [search, setSearch] = useState("");
  const [data, setData] = useState<{ total: number; page: number; pageSize: number; items: ListingRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    listingsApi
      .lookups()
      .then((l) => {
        setLookups(l);
        // Spec Q5: the county filter starts on the MVP counties (Ada + Canyon).
        // A link like /listings?sourceId=… (from the Sources page) shows that source across all counties.
        const sourceId = new URLSearchParams(window.location.search).get("sourceId") ?? "";
        setFilters((f) =>
          preset ? { ...f, ...preset } : sourceId ? { ...f, sourceId } : { ...f, countyIds: l.counties.filter((c) => c.isMvp).map((c) => c.id).join(",") },
        );
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const load = useCallback(() => {
    if (!lookups) return;
    listingsApi
      .list(filters)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, [filters, lookups]);

  useEffect(() => {
    load();
  }, [load]);

  // Search as you type, a beat after the last keystroke.
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.q === search ? f : { ...f, q: search, page: "1" })), 300);
    return () => clearTimeout(t);
  }, [search]);

  const set = (key: keyof ListingFilters, value: string) => setFilters((f) => ({ ...f, [key]: value, page: "1" }));

  async function act(label: string, action: () => Promise<unknown>) {
    setNotice(null);
    setError(null);
    try {
      await action();
      setNotice(label);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  /** The whole row opens the listing; ctrl/⌘/middle-click opens it in a new tab. Links and buttons inside keep their own behaviour. */
  function openRow(e: React.MouseEvent, id: string) {
    if ((e.target as HTMLElement).closest("a, button, summary, select, input, [data-row-ignore]")) return;
    if (window.getSelection()?.toString()) return; // the user was selecting text
    if (e.ctrlKey || e.metaKey || e.button === 1) window.open(`/listings/${id}`, "_blank");
    else router.push(`/listings/${id}`);
  }

  const mvpIds = lookups?.counties.filter((c) => c.isMvp).map((c) => c.id).join(",") ?? "";
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="border border-ink">
      {/* Filters */}
      <div className="space-y-3 border-b border-ink p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="flex flex-1 items-center gap-2 border border-ink/30 bg-cream px-3 py-2 text-sm focus-within:border-ink">
            <Search className="h-4 w-4 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search address, parcel, file or case number…"
              className="w-full bg-transparent focus:outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {(["needs_recheck", "sale_date_passed"] as const).map((flag) => (
              <button
                key={flag}
                type="button"
                onClick={() => set("flag", filters.flag === flag ? "" : flag)}
                className={`border px-3 py-2 text-sm ${filters.flag === flag ? "border-terracotta bg-terracotta text-cream" : "border-ink/30 hover:border-ink"}`}
              >
                {BADGE_LABELS[flag]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-8">
          <FilterSelect label="Listing type" value={filters.listingType} onChange={(v) => set("listingType", v)} options={LISTING_TYPE_LABELS} />
          <FilterSelect label="Sale type" value={filters.saleType} onChange={(v) => set("saleType", v)} options={SALE_TYPE_LABELS} />
          <FilterSelect label="Status" value={filters.status} onChange={(v) => set("status", v)} options={STATUS_LABELS} />
          <FilterSelect
            label="County"
            value={filters.countyIds}
            onChange={(v) => set("countyIds", v)}
            allLabel="All counties"
            options={{
              ...(mvpIds ? { [mvpIds]: "Ada + Canyon" } : {}),
              ...Object.fromEntries((lookups?.counties ?? []).map((c) => [String(c.id), c.name])),
            }}
          />
          {!preset && <FilterSelect label="Published" value={filters.published} onChange={(v) => set("published", v)} options={{ true: "Published", false: "Not published" }} />}
          {!preset && <FilterSelect
            label="Source"
            value={filters.sourceId}
            onChange={(v) => set("sourceId", v)}
            options={Object.fromEntries((lookups?.sources ?? []).map((s) => [s.id, s.name]))}
          />}
          <DateFilter label="Sale from" value={filters.saleFrom} onChange={(v) => set("saleFrom", v)} />
          <DateFilter label="Sale to" value={filters.saleTo} onChange={(v) => set("saleTo", v)} />
        </div>
      </div>

      {notice && <p className="border-b border-ink/15 bg-paper px-4 py-2 text-sm">{notice}</p>}
      {error && <p className="border-b border-ink/15 px-4 py-2 text-sm text-terracotta">{error}</p>}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead>
            <tr className="border-b border-ink">
              {["Property", "County", "Type", "Sale", "Bid / price", "Status", "Published", "Verified", ""].map((h) => (
                <th key={h} className="label px-4 py-3 text-[10px] font-semibold text-muted">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!data && !error && (
              <tr>
                <td colSpan={9}>
                  <PanelLoader />
                </td>
              </tr>
            )}
            {data?.items.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-sm text-muted">
                  No listings match these filters.{" "}
                  <Link href="/listings/new" className="text-ink underline decoration-terracotta underline-offset-4">
                    Add a listing
                  </Link>
                </td>
              </tr>
            )}
            {data?.items.map((l) => {
              const isAuction = l.listingType === "defaulted_auction";
              return (
                <tr
                  key={l.id}
                  onClick={(e) => openRow(e, l.id)}
                  onAuxClick={(e) => e.button === 1 && openRow(e, l.id)}
                  className="cursor-pointer border-b border-ink/15 align-top last:border-0 hover:bg-paper/60"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-start gap-3">
                      {l.photoId ? (
                        <img src={photoUrl(l.photoId)} alt="" className="h-11 w-14 shrink-0 bg-paper object-cover" />
                      ) : (
                        <div className="flex h-11 w-14 shrink-0 items-center justify-center bg-paper text-[9px] uppercase tracking-label text-muted">
                          No photo
                        </div>
                      )}
                      <div className="min-w-0">
                        <Link href={`/listings/${l.id}`} className="block max-w-[240px] truncate font-display text-[15px] hover:text-terracotta">
                          {l.address || "No street address"}
                        </Link>
                        <p className="text-xs text-muted">
                          {l.city || "—"} ·{" "}
                          <Link href={`/properties/${l.propertyId}`} className="hover:text-ink hover:underline">
                            property
                          </Link>
                        </p>
                        {l.badges.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {l.badges.map((b) => (
                              <span key={b} className="label bg-terracotta px-1.5 py-0.5 text-[9px] text-cream">
                                {BADGE_LABELS[b]}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{l.county.name}</td>
                  <td className="px-4 py-3">
                    <p className="label text-[10px]">{LISTING_TYPE_LABELS[l.listingType]}</p>
                    <p className="text-xs text-muted">{SALE_TYPE_LABELS[l.saleType]}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{isAuction || l.saleDate ? formatSale(l.saleDate, l.saleTime, l.saleTz) : "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-display text-base">
                    {isAuction ? formatMoney(l.openingBid) : formatMoney(l.listPrice)}
                    {isAuction && l.openingBid === null && l.openingBidNote && (
                      <span className="block font-sans text-xs text-muted">Source: {l.openingBidNote}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`label inline-block whitespace-nowrap border px-2 py-1 text-[10px] ${STATUS_STYLES[l.status]}`}>
                      {STATUS_LABELS[l.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`label text-[10px] ${l.published ? "text-ink" : "text-muted"}`}>{l.published ? "Live" : "Draft"}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">
                    {sinceDays(l.lastVerifiedAt) === 0 ? "Today" : `${sinceDays(l.lastVerifiedAt)}d ago`}
                  </td>
                  <td className="px-4 py-3">
                    <RowActions
                      row={l}
                      canPublish={canPublish}
                      onAction={act}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-ink px-4 py-3 text-sm text-muted">
        <span>{data ? `${data.total} listing${data.total === 1 ? "" : "s"}` : ""}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!data || data.page <= 1}
            onClick={() => set("page", String((data?.page ?? 1) - 1))}
            className="border border-ink/30 px-3 py-1.5 hover:border-ink disabled:opacity-40"
          >
            Previous
          </button>
          <span className="tabular-nums">
            {data?.page ?? 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={!data || data.page >= totalPages}
            onClick={() => setFilters((f) => ({ ...f, page: String((data?.page ?? 1) + 1) }))}
            className="border border-ink/30 px-3 py-1.5 hover:border-ink disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

function RowActions({
  row,
  canPublish,
  onAction,
}: {
  row: ListingRow;
  canPublish: boolean;
  onAction: (label: string, action: () => Promise<unknown>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const item = "block w-full px-3 py-2 text-left text-sm hover:bg-paper";

  // Float the menu over the page (the table scrolls sideways and would clip it), flipping up near the bottom.
  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const place = () => {
      const b = button.current!.getBoundingClientRect();
      const h = menu.current?.offsetHeight ?? 360;
      const below = b.bottom + 4 + h <= window.innerHeight;
      setPos({ top: below ? b.bottom + 4 : Math.max(8, b.top - 4 - h), left: Math.max(8, b.right - 224) });
    };
    place();
    const close = () => setOpen(false);
    const outside = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) close();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 items-center gap-1 border border-ink/30 px-2 text-xs hover:border-ink"
      >
        Actions <ChevronDown className="h-3 w-3" />
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            data-row-ignore
            onClick={() => setOpen(false)}
            style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
            className="fixed z-50 w-56 border border-ink bg-cream shadow-[0_8px_24px_rgba(20,18,16,0.12)]"
          >
            <Link href={`/listings/${row.id}`} className={item}>
              Edit
            </Link>
            <button type="button" className={item} onClick={() => onAction("Marked verified.", () => listingsApi.verify(row.id))}>
              Mark verified
            </button>
            {canPublish &&
              (row.published ? (
                <button type="button" className={item} onClick={() => onAction("Unpublished.", () => listingsApi.unpublish(row.id))}>
                  Unpublish
                </button>
              ) : (
                <button type="button" className={item} onClick={() => onAction("Published.", () => listingsApi.publish(row.id))}>
                  Publish
                </button>
              ))}
            <Link href={`/listings/new?from=${row.id}`} className={item}>
              Duplicate as new listing
            </Link>
            <div className="border-t border-ink/15 px-3 pb-1 pt-2">
              <p className="label text-[9px] text-muted">Change status</p>
            </div>
            {(Object.keys(STATUS_LABELS) as ListingStatus[])
              .filter((s) => s !== row.status)
              .map((s) => (
                <button
                  key={s}
                  type="button"
                  className={item}
                  onClick={() => onAction(`Status changed to ${STATUS_LABELS[s]}.`, () => listingsApi.setStatus(row.id, s))}
                >
                  → {STATUS_LABELS[s]}
                </button>
              ))}
          </div>,
          document.body,
        )}
    </>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel = "All",
}: {
  label: string;
  value: string | undefined;
  onChange: (v: string) => void;
  options: Record<string, string>;
  allLabel?: string;
}) {
  return (
    <label className="block">
      <span className="label text-[9px] text-muted">{label}</span>
      <Select
        variant="filter"
        aria-label={label}
        value={value ?? ""}
        onChange={onChange}
        options={[{ value: "", label: allLabel }, ...optionsFrom(options)]}
      />
    </label>
  );
}

function DateFilter({ label, value, onChange }: { label: string; value: string | undefined; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="label text-[9px] text-muted">{label}</span>
      <input
        type="date"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full border border-ink/30 bg-cream px-2 py-1 text-sm focus:border-ink focus:outline-none"
      />
    </label>
  );
}
