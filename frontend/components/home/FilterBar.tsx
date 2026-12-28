import Link from "next/link";
import type { ListingSearch } from "@/lib/listings";
import { ChevronDown, Search } from "../ui/Icons";

const types = [
  ["", "All"],
  ["defaulted_auction", "Auction"],
  ["foreclosure", "Bank-owned"],
  ["open_for_sale", "Open market"],
] as const;

/** Filters only AI search sets. They stay applied when the visitor changes the ones shown here. */
const EXTRA = ["saleType", "propertyType", "places", "maxBeds", "minBaths", "maxBaths", "minPrice", "minSqft", "minLotAcres", "saleFrom", "saleTo"] as const;

const prices = ["100000", "200000", "300000", "400000", "500000", "750000", "1000000"];
const usdShort = (v: string) => (Number(v) >= 1_000_000 ? `$${Number(v) / 1_000_000}M` : `$${Number(v) / 1000}k`);

function Select({ name, label, value, options }: { name: string; label: string; value?: string; options: [string, string][] }) {
  return (
    <label className="relative flex w-full flex-col px-4 py-3 hover:bg-paper md:px-5">
      <span className="label text-[10px] text-muted">{label}</span>
      <select name={name} defaultValue={value ?? ""} className="filter-select mt-1 w-full appearance-none bg-transparent pr-6 font-display text-base focus:outline-none md:text-lg">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute bottom-4 right-4 h-4 w-4" />
    </label>
  );
}

/** Filters submit as a normal GET form, so results are linkable and work without JavaScript. */
export function FilterBar({
  search,
  total,
  basePath = "/",
  defaultSort = "sale_date",
  submitTo,
}: {
  search: ListingSearch;
  total: number | null;
  basePath?: string;
  defaultSort?: "sale_date" | "newest";
  /** Where Apply and the type tabs send the visitor (the listings page) when it is not the page the bar is on. */
  submitTo?: string;
}) {
  const home = basePath === "/";
  const target = home ? "/#listings" : `${basePath}#results`;
  const sortOptions: [string, string][] = [
    ["", defaultSort === "newest" ? "Newest" : "Soonest auction"],
    defaultSort === "newest" ? ["sale_date", "Soonest auction"] : ["newest", "Newest"],
    ["price_asc", "Lowest price"],
    ["price_desc", "Highest price"],
  ];
  const withType = (t: string) => {
    const qs = new URLSearchParams(Object.entries({ ...search, listingType: t, page: "" }).filter(([, v]) => v) as [string, string][]);
    return submitTo ? `${submitTo}?${qs}#results` : `${home ? "/" : basePath}?${qs}${home ? "#listings" : "#results"}`;
  };
  const sortLabel = { sale_date: "soonest auction first", newest: "newest", price_asc: "lowest price", price_desc: "highest price" }[
    (search.sort as "sale_date") || defaultSort
  ];

  return (
    <form action={submitTo ? `${submitTo}#results` : target} method="get" className="border border-ink bg-cream">
      {search.listingType && <input type="hidden" name="listingType" value={search.listingType} />}
      {EXTRA.map((k) => search[k] && <input key={k} type="hidden" name={k} value={search[k]} />)}
      <div className="grid grid-cols-2 divide-ink/25 md:grid-cols-[1.6fr_0.8fr_1fr_1fr_auto] md:divide-x">
        <label className="col-span-2 flex flex-col border-b border-ink/25 px-4 py-3 md:col-span-1 md:border-0 md:px-5">
          <span className="label text-[10px] text-muted">City, ZIP or county</span>
          <span className="mt-1 flex items-center gap-2">
            <Search className="h-4 w-4 shrink-0 text-muted" />
            <input name="q" defaultValue={search.q} placeholder="e.g. Boise, 83605, Canyon" className="w-full bg-transparent font-display text-lg placeholder:text-ink/35 focus:outline-none" />
          </span>
        </label>
        <div className="border-b border-r border-ink/25 md:border-0">
          <Select name="minBeds" label="Beds" value={search.minBeds} options={[["", "Any"], ...[...new Set(["1", "2", "3", "4", ...(search.minBeds ? [search.minBeds] : [])])].sort((a, b) => Number(a) - Number(b)).map((n) => [n, `${n}+`] as [string, string])]} />
        </div>
        <div className="border-b border-ink/25 md:border-0">
          <Select name="maxPrice" label="Max price" value={search.maxPrice} options={[["", "Any"], ...(search.maxPrice && !prices.includes(search.maxPrice) ? [search.maxPrice, ...prices] : prices).sort((a, b) => Number(a) - Number(b)).map((p) => [p, `Up to ${usdShort(p)}`] as [string, string])]} />
        </div>
        <div className="border-b border-r border-ink/25 md:border-0">
          <Select
            name="sort"
            label="Sort"
            value={search.sort}
            options={sortOptions}
          />
        </div>
        <div className="flex items-center border-b border-ink/25 p-3 md:border-0">
          <button type="submit" className="btn-ink w-full py-3">
            Apply
          </button>
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-ink px-4 py-3 text-sm md:flex-row md:items-center md:justify-between md:px-5">
        <div className="flex flex-wrap gap-1.5">
          {types.map(([value, label]) => (
            <Link
              key={label}
              href={withType(value)}
              scroll={false}
              className={`label rounded-sm border px-3 py-1.5 text-[10px] ${
                (search.listingType ?? "") === value ? "border-ink bg-ink text-cream" : "border-ink/30 hover:border-ink"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
        <span>
          {total !== null && (
            <>
              <strong className="font-semibold">{total}</strong> {total === 1 ? "property" : "properties"} ·{" "}
            </>
          )}
          <span className="text-muted">sorted by {sortLabel}</span>
          {Object.values(search).some(Boolean) && (
            <Link href={target} className="ml-3 text-terracotta underline-offset-4 hover:underline">
              Clear
            </Link>
          )}
        </span>
      </div>
    </form>
  );
}
