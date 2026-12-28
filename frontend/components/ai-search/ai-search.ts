// AI search: turns a sentence into listings page parameters, and describes those parameters back to the visitor.

import { api, ApiError } from "@/lib/api";
import { formatDate, formatUSD, LISTING_TYPE_LABELS, PROPERTY_TYPE_LABELS, SALE_TYPE_LABELS, type ListingSearch, type ListingType, type SaleType } from "@/lib/listings";
import { parseSearch } from "@/lib/parse-search";

/**
 * The /listings URL for a sentence. The backend asks the AI; if that isn't available for any reason,
 * the simple word rules are used instead, so the search box always works.
 */
export async function aiSearchUrl(text: string) {
  let params: Record<string, string>;
  let ignored: string[] = [];
  let basic = false;
  let why = "";
  try {
    const r = await api<{ filters: Record<string, string>; ignored: string[] }>("/ai-search", { method: "POST", body: JSON.stringify({ text }) });
    params = r.filters;
    ignored = r.ignored;
  } catch (e) {
    params = parseSearch(text).params;
    basic = true;
    // 401: not signed in; 402: this month's free messages are used up. Either way the word search still answers.
    if (e instanceof ApiError && (e.status === 401 || e.status === 402)) why = e.status === 401 ? "signin" : "limit";
  }
  const qs = new URLSearchParams({ ...params, ai: text });
  if (ignored.length) qs.set("skip", ignored.join(","));
  if (basic) qs.set("basic", "1");
  if (why) qs.set("why", why);
  // Nothing to filter by (a sort order alone doesn't count): the page says so and offers examples.
  if (Object.keys(params).every((k) => k === "sort")) qs.set("none", "1");
  return `/listings?${qs}#results`;
}

export type Chip = { label: string; key: keyof ListingSearch; /** What the parameter becomes when this chip is removed. */ rest: string };

const SORT_LABELS: Record<string, string> = { newest: "Newest first", sale_date: "Soonest auction first", price_asc: "Lowest price first", price_desc: "Highest price first" };

/** One removable chip per active filter. */
export function chips(s: ListingSearch): Chip[] {
  const money = (v: string) => (Number.isFinite(Number(v)) ? formatUSD(Number(v)) : v);
  const list: Chip[] = [];
  const add = (key: keyof ListingSearch, label: string | null | undefined, rest = "") => label && list.push({ key, label, rest });

  if (s.listingType) add("listingType", LISTING_TYPE_LABELS[s.listingType as ListingType]);
  if (s.saleType) add("saleType", SALE_TYPE_LABELS[s.saleType as SaleType]);
  if (s.propertyType) add("propertyType", PROPERTY_TYPE_LABELS[s.propertyType]);
  if (s.q) add("q", s.q);
  const places = s.places?.split(",").filter(Boolean) ?? [];
  for (const p of places) add("places", p, places.filter((x) => x !== p).join(","));
  if (s.minBeds) add("minBeds", `${s.minBeds}+ beds`);
  if (s.maxBeds) add("maxBeds", `At most ${s.maxBeds} bed${s.maxBeds === "1" ? "" : "s"}`);
  if (s.minBaths) add("minBaths", `${s.minBaths}+ baths`);
  if (s.maxBaths) add("maxBaths", `At most ${s.maxBaths} bath${s.maxBaths === "1" ? "" : "s"}`);
  if (s.minPrice) add("minPrice", `From ${money(s.minPrice)}`);
  if (s.maxPrice) add("maxPrice", `Up to ${money(s.maxPrice)}`);
  if (s.minSqft) add("minSqft", `${Number(s.minSqft).toLocaleString("en-US")}+ sq ft`);
  if (s.minLotAcres) add("minLotAcres", `${s.minLotAcres}+ acre lot`);
  if (s.saleFrom) add("saleFrom", `Sale from ${formatDate(s.saleFrom) ?? s.saleFrom}`);
  if (s.saleTo) add("saleTo", `Sale by ${formatDate(s.saleTo) ?? s.saleTo}`);
  if (s.sort) add("sort", SORT_LABELS[s.sort]);
  return list;
}
