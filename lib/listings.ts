// Published Idaho listings from the backend's public API (GET /api/v1/public/*).
// Fetched on the server; images and documents load in the browser through the /api/v1 proxy.

const BACKEND = (process.env.BACKEND_URL || "http://localhost:4000").replace(/\/$/, "");

export type ListingType = "defaulted_auction" | "foreclosure" | "open_for_sale";
export type SaleType = "trustee_sale" | "sheriff_sale" | "tax_deed" | "reo" | "online_auction" | "open_market";
export type ListingStatus = "active" | "on_hold" | "under_offer" | "sold";

export type ListingCard = {
  id: string;
  listingType: ListingType;
  saleType: SaleType;
  status: ListingStatus;
  saleDate: string | null;
  saleTime: string | null;
  saleTz: string | null;
  auctionFormat: "in_person" | "online" | "not_applicable";
  openingBid: number | null;
  openingBidNote: string | null;
  listPrice: number | null;
  publishedAt: string | null;
  address: string | null;
  city: string | null;
  zip: string | null;
  county: string;
  propertyType: string | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  summary: string | null;
  photoId: string | null;
  photoCount: number;
};

export type ListingDetail = ListingCard & {
  property: {
    addressStreet: string | null;
    city: string | null;
    state: string;
    zip: string | null;
    county: string;
    parcelNumber: string | null;
    legalDescription: string | null;
    latitude: number | null;
    longitude: number | null;
    propertyType: string | null;
    beds: number | null;
    baths: number | null;
    sqft: number | null;
    lotAcres: number | null;
    yearBuilt: number | null;
    assessedValue: number | null;
    assessedYear: number | null;
    occupancy: "occupied" | "vacant" | "unknown";
    description: string | null;
  };
  sale: {
    saleLocation: string | null;
    auctionFormat: string;
    reservePrice: number | null;
    buyerPremium: string | null;
    paymentTerms: string | null;
    financingAvailable: boolean | null;
    redemptionPeriod: string | null;
  };
  legal: {
    fileNumber: string | null;
    caseNumber: string | null;
    sheriffCaseNumber: string | null;
    court: string | null;
    deedOfTrustDate: string | null;
    nodRecordedDate: string | null;
    amountOwing: number | null;
    amountOwingAsOf: string | null;
    judgmentAmount: number | null;
    loanType: string | null;
  };
  source: { name: string; url: string };
  parties: { role: string; name: string }[];
  photos: { id: string; caption: string | null }[];
  documents: { id: string; type: string; filename: string; mime: string; sizeBytes: number; recordedDate: string | null }[];
  lastVerifiedAt: string;
};

type ListingStats = { total: number; auctions: number; bankOwned: number; openForSale: number; counties: number };

export type ListingSearch = Partial<{
  listingType: string;
  countyId: string;
  q: string;
  minBeds: string;
  maxBeds: string;
  maxPrice: string;
  saleType: string;
  places: string;
  minPrice: string;
  minBaths: string;
  maxBaths: string;
  minSqft: string;
  minLotAcres: string;
  propertyType: string;
  saleFrom: string;
  saleTo: string;
  sort: string;
  page: string;
  pageSize: string;
}>;

async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${BACKEND}/api/v1/public${path}`, { cache: "no-store" });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null; // backend down: pages show an "unavailable" state instead of crashing
  }
}

export function searchListings(params: ListingSearch) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
  return get<{ total: number; page: number; pageSize: number; items: ListingCard[] }>(`/listings?${qs}`);
}

export const getListing = (id: string) =>
  /^[0-9a-f-]{36}$/i.test(id) ? get<ListingDetail>(`/listings/${id}`) : Promise.resolve(null);

export const getStats = () => get<ListingStats>("/stats");

// ---------- URLs ----------

export const photoUrl = (id: string) => `/api/v1/public/photos/${id}`;
export const documentUrl = (id: string) => `/api/v1/public/documents/${id}`;

// ---------- labels + formatting ----------

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  defaulted_auction: "Auction",
  foreclosure: "Bank-owned",
  open_for_sale: "Open market",
};

export const SALE_TYPE_LABELS: Record<SaleType, string> = {
  trustee_sale: "Trustee auction",
  sheriff_sale: "Sheriff auction",
  tax_deed: "Tax deed auction",
  reo: "Bank-owned (REO)",
  online_auction: "Online auction",
  open_market: "Open market",
};

export const STATUS_LABELS: Record<ListingStatus, string> = {
  active: "For sale",
  on_hold: "On hold",
  under_offer: "Pending",
  sold: "Sold",
};

export const PROPERTY_TYPE_LABELS: Record<string, string> = {
  single_family: "Single family",
  condo_townhome: "Condo / townhome",
  multi_family: "Multi-family",
  manufactured: "Manufactured",
  land: "Land",
  commercial: "Commercial",
  other: "Other",
};

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  notice_of_default: "Notice of default",
  notice_of_trustee_sale: "Trustee auction notice",
  sheriff_notice: "Sheriff notice",
  court_document: "Court document",
  tax_deed_list: "Tax deed list",
  trustees_deed: "Trustee’s deed",
  listing_sheet: "Listing sheet",
  other: "Document",
};

export const PARTY_ROLE_LABELS: Record<string, string> = {
  lender: "Lender",
  trustee: "Trustee",
  plaintiff: "Plaintiff",
  attorney: "Attorney",
  listing_agent: "Listing agent",
  borrower: "Borrower",
  defendant: "Defendant",
};

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const formatUSD = (v: number) => usd.format(v);

/** The headline price: opening bid for auctions, list price otherwise. Unknown is never shown as $0. */
export function price(l: Pick<ListingCard, "listingType" | "openingBid" | "listPrice">) {
  const auction = l.listingType === "defaulted_auction";
  const value = auction ? l.openingBid : l.listPrice;
  return { label: auction ? "Starting price" : "List price", text: value === null ? "Not announced" : formatUSD(value), known: value !== null };
}

const tzShort = (tz: string | null) => (tz === "America/Los_Angeles" ? "PT" : tz === "America/Boise" ? "MT" : "");

export function formatDate(d: string | null, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  if (!d) return null;
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
}

/** "Dec 3, 2026 · 11:00 AM MT" — always with the zone, since Idaho spans two. */
export function formatSale(date: string | null, time: string | null, tz: string | null) {
  const d = formatDate(date);
  if (!d) return null;
  if (!time) return d;
  const [h, m] = time.split(":").map(Number);
  return `${d} · ${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"} ${tzShort(tz)}`.trim();
}

export const formatSqft = (n: number | null) => (n ? `${n.toLocaleString("en-US")} sq ft` : null);

export const title = (l: Pick<ListingCard, "address" | "city">) => l.address || (l.city ? `Property in ${l.city}` : "Address not published");
export const place = (l: Pick<ListingCard, "city" | "county">) => [l.city, `${l.county} County`].filter(Boolean).join(", ");

export function bedsBaths(l: Pick<ListingCard, "beds" | "baths">) {
  if (l.beds === null && l.baths === null) return null;
  return [l.beds !== null && `${l.beds} bd`, l.baths !== null && `${l.baths} ba`].filter(Boolean).join(" · ");
}

// ---------- subscription plans ----------

export type PlanInterval = "month" | "quarter" | "year" | "one_time";

export type PublicPlan = {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  /** Minor units (cents). */
  priceAmount: number;
  currency: string;
  interval: PlanInterval;
  trialDays: number;
  /** AI assistant messages per billing period; null = unlimited. */
  aiMessagesPerMonth: number | null;
  /** AI tokens per billing period; null = unlimited. */
  aiTokensPerMonth: number | null;
  features: string[];
  badge: string | null;
  ctaLabel: string | null;
};

export const getPlans = () => get<{ plans: PublicPlan[] }>("/plans").then((r) => r?.plans ?? null);

export const INTERVAL_SUFFIX: Record<PlanInterval, string> = {
  month: "per month",
  quarter: "per quarter",
  year: "per year",
  one_time: "one-time",
};

export function formatPlanPrice(p: Pick<PublicPlan, "priceAmount" | "currency">) {
  if (p.priceAmount === 0) return "Free";
  const whole = p.priceAmount % 100 === 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: p.currency,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(p.priceAmount / 100);
  } catch {
    return `${p.currency} ${(p.priceAmount / 100).toFixed(2)}`;
  }
}
