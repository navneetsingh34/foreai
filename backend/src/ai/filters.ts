// The filters AI search may set. Whatever the model sends is checked here; anything unknown is dropped.

import { LISTING_TYPES, PROPERTY_TYPES, SALE_TYPES } from '../listings/listing-rules';

export const SORTS = ['sale_date', 'newest', 'price_asc', 'price_desc'] as const;

/** Same names as the listings page's URL parameters, all as strings. */
export type AiFilters = Partial<
  Record<
    | 'listingType'
    | 'saleType'
    | 'q'
    | 'places'
    | 'minBeds'
    | 'maxBeds'
    | 'minBaths'
    | 'maxBaths'
    | 'minPrice'
    | 'maxPrice'
    | 'minSqft'
    | 'minLotAcres'
    | 'propertyType'
    | 'saleFrom'
    | 'saleTo'
    | 'sort',
    string
  >
>;

export type AiSearchResult = {
  filters: AiFilters;
  /** Wishes in the sentence that no filter covers, e.g. "good schools". */
  ignored: string[];
};

const PLACE = /^[A-Za-z][A-Za-z0-9 .'’-]{1,39}$|^\d{5}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const oneOf = (v: unknown, allowed: readonly string[]) => (typeof v === 'string' && allowed.includes(v) ? v : undefined);

/** A number within range, or undefined. Zero and negatives mean "not asked". */
function num(v: unknown, max: number, whole = true) {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  if (!Number.isFinite(n) || n <= 0 || n > max) return undefined;
  return String(whole ? Math.round(n) : Math.round(n * 100) / 100);
}

function date(v: unknown) {
  if (typeof v !== 'string' || !DATE.test(v)) return undefined;
  const d = new Date(`${v}T00:00:00Z`);
  // Rejects impossible dates such as 2027-02-31.
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) ? v : undefined;
}

export function cleanResult(raw: unknown): AiSearchResult {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const places = [
    ...new Set(
      (Array.isArray(r.places) ? r.places : [])
        .filter((p): p is string => typeof p === 'string')
        .map((p) => p.trim().replace(/\s+county$/i, ''))
        .filter((p) => PLACE.test(p)),
    ),
  ].slice(0, 8);

  const entries: [keyof AiFilters, string | undefined][] = [
    ['listingType', oneOf(r.listingType, LISTING_TYPES)],
    ['saleType', oneOf(r.saleType, SALE_TYPES)],
    // One place goes into the normal search box; several need their own parameter.
    ['q', places.length === 1 ? places[0] : undefined],
    ['places', places.length > 1 ? places.join(',') : undefined],
    ['minBeds', num(r.minBeds, 20)],
    ['maxBeds', num(r.maxBeds, 20)],
    ['minBaths', num(r.minBaths, 20, false)],
    ['maxBaths', num(r.maxBaths, 20, false)],
    ['minPrice', num(r.minPrice, 100_000_000)],
    ['maxPrice', num(r.maxPrice, 100_000_000)],
    ['minSqft', num(r.minSqft, 100_000)],
    ['minLotAcres', num(r.minLotAcres, 10_000, false)],
    ['propertyType', oneOf(r.propertyType, PROPERTY_TYPES)],
    ['saleFrom', date(r.saleFrom)],
    ['saleTo', date(r.saleTo)],
    ['sort', oneOf(r.sort, SORTS)],
  ];
  const filters: AiFilters = {};
  for (const [key, value] of entries) if (value !== undefined) filters[key] = value;

  // The model often says the same thing twice; keep one so the visitor doesn't see two chips for it.
  // These sale types only exist under one listing type, which therefore adds nothing.
  if (['trustee_sale', 'sheriff_sale', 'tax_deed'].includes(filters.saleType ?? '') && filters.listingType === 'defaulted_auction') delete filters.listingType;
  // And these two are what the listing type already means ("bank owned", "open market").
  if (filters.listingType === 'foreclosure' && filters.saleType === 'reo') delete filters.saleType;
  if (filters.listingType === 'open_for_sale' && filters.saleType === 'open_market') delete filters.saleType;

  const ignored = (Array.isArray(r.ignored) ? r.ignored : [])
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    .map((s) => s.replace(/[\r\n,]+/g, ' ').trim().slice(0, 40))
    .slice(0, 4);

  return { filters, ignored };
}

const posInt = (v: string | undefined) => (v && /^\d+$/.test(v) ? Number(v) : undefined);
const posNum = (v: string | undefined) => (v && /^\d+(\.\d+)?$/.test(v) ? Number(v) : undefined);

/** Checked filters as the public listings query. */
export function toPublicQuery(f: AiFilters, pageSize: number) {
  return {
    listingType: f.listingType,
    saleType: f.saleType,
    q: f.q,
    places: f.places?.split(',').filter(Boolean),
    minBeds: posInt(f.minBeds),
    maxBeds: posInt(f.maxBeds),
    minBaths: posNum(f.minBaths),
    maxBaths: posNum(f.maxBaths),
    minPrice: posInt(f.minPrice),
    maxPrice: posInt(f.maxPrice),
    minSqft: posInt(f.minSqft),
    minLotAcres: posNum(f.minLotAcres),
    propertyType: f.propertyType,
    saleFrom: f.saleFrom,
    saleTo: f.saleTo,
    sort: (f.sort as 'sale_date' | 'newest' | 'price_asc' | 'price_desc' | undefined) ?? 'sale_date',
    page: 1,
    pageSize,
  };
}
