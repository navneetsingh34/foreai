// Listing types, labels and API calls (FOREAI Admin Panel Data Spec v1.0).
import { api, ApiError } from "./api";

// ---------- enums + UI labels (spec section 4) ----------

export const LISTING_TYPE_LABELS = {
  defaulted_auction: "Defaulted / Auction",
  foreclosure: "Foreclosure (bank-owned)",
  open_for_sale: "Open for Sale",
} as const;

export const SALE_TYPE_LABELS = {
  trustee_sale: "Trustee sale (non-judicial)",
  sheriff_sale: "Sheriff sale (judicial)",
  tax_deed: "Tax deed auction",
  reo: "Bank-owned (REO)",
  online_auction: "Online auction",
  open_market: "Open-market sale",
} as const;

export const STATUS_LABELS = {
  active: "Active",
  on_hold: "On Hold",
  under_offer: "Under Offer",
  sold: "Sold",
  withdrawn: "Withdrawn",
} as const;

export const AUCTION_FORMAT_LABELS = {
  in_person: "In person",
  online: "Online",
  not_applicable: "Not an auction",
} as const;

export const PROPERTY_TYPE_LABELS = {
  single_family: "Single family",
  condo_townhome: "Condo / townhome",
  multi_family: "Multi-family",
  manufactured: "Manufactured",
  land: "Land",
  commercial: "Commercial",
  other: "Other",
} as const;

export const OCCUPANCY_LABELS = { occupied: "Occupied", vacant: "Vacant", unknown: "Unknown" } as const;

export const PARTY_ROLE_LABELS = {
  borrower: "Borrower",
  lender: "Lender",
  trustee: "Trustee",
  plaintiff: "Plaintiff",
  defendant: "Defendant",
  attorney: "Attorney",
  listing_agent: "Listing agent",
} as const;

export const TIME_ZONES = {
  "America/Boise": { short: "MT", label: "Mountain (America/Boise)" },
  "America/Los_Angeles": { short: "PT", label: "Pacific (America/Los_Angeles)" },
} as const;

export type ListingType = keyof typeof LISTING_TYPE_LABELS;
export type SaleType = keyof typeof SALE_TYPE_LABELS;
export type ListingStatus = keyof typeof STATUS_LABELS;
export type AuctionFormat = keyof typeof AUCTION_FORMAT_LABELS;
export type PartyRole = keyof typeof PARTY_ROLE_LABELS;
export type TimeZone = keyof typeof TIME_ZONES;
export type Badge = "needs_recheck" | "sale_date_passed";

export const BADGE_LABELS: Record<Badge, string> = {
  needs_recheck: "Needs re-check",
  sale_date_passed: "Sale date passed",
};

// ---------- formatting ----------

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Unknown money is null and shows "Not announced" (spec section 8); never shown as $0. */
export function formatMoney(v: number | null | undefined, note?: string | null) {
  if (v === null || v === undefined) return note ? `Not announced (${note})` : "Not announced";
  return usd.format(v);
}

export function formatSale(date: string | null, time: string | null, tz: string | null) {
  if (!date) return "No date";
  const d = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  if (!time) return d;
  const [h, m] = time.split(":").map(Number);
  const t = `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  const zone = tz && tz in TIME_ZONES ? TIME_ZONES[tz as TimeZone].short : "";
  return `${d} · ${t}${zone ? ` ${zone}` : ""}`;
}

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

// ---------- API types ----------

export type County = { id: number; name: string; defaultTz: TimeZone; isMvp: boolean };
export type Source = {
  id: string;
  name: string;
  website: string;
  category: string;
  role: string;
  feedsListingType: string | null;
  notes: string | null;
};

export type StatusSuggestion = {
  match: string[];
  status: ListingStatus | null;
  followUp: string;
  promptForeclosure?: boolean;
  bidNote?: boolean;
};

export type Lookups = {
  counties: County[];
  sources: Source[];
  rules: {
    saleTypesByListingType: Record<ListingType, SaleType[]>;
    auctionFormatDefaults: Record<SaleType, AuctionFormat | null>;
    redemptionDefaults: Partial<Record<SaleType, string>>;
    statusSuggestions: StatusSuggestion[];
  };
};

export type ListingRow = {
  id: string;
  propertyId: string;
  address: string | null;
  city: string | null;
  county: { id: number; name: string };
  photoId: string | null;
  listingType: ListingType;
  saleType: SaleType;
  status: ListingStatus;
  saleDate: string | null;
  saleTime: string | null;
  saleTz: string | null;
  openingBid: number | null;
  openingBidNote: string | null;
  listPrice: number | null;
  published: boolean;
  source: string;
  lastVerifiedAt: string;
  updatedAt: string;
  badges: Badge[];
};

/** Property fields as edited in the form (numbers as numbers, blanks as null). */
export type PropertyValues = {
  addressStreet: string | null;
  city: string | null;
  zip: string | null;
  countyId: number | null;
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
  ownerOfRecord: string | null;
  occupancy: string | null;
  description: string | null;
};

export type ListingValues = {
  listingType: ListingType;
  saleType: SaleType;
  status: ListingStatus;
  sourceStatusRaw: string | null;
  saleDate: string | null;
  saleTime: string | null;
  saleTz: TimeZone | null;
  saleLocation: string | null;
  auctionFormat: AuctionFormat;
  openingBid: number | null;
  openingBidNote: string | null;
  listPrice: number | null;
  reservePrice: number | null;
  buyerPremium: string | null;
  paymentTerms: string | null;
  financingAvailable: boolean | null;
  redemptionPeriod: string | null;
  finalSalePrice: number | null;
  fileNumber: string | null;
  caseNumber: string | null;
  sheriffCaseNumber: string | null;
  court: string | null;
  deedOfTrustDate: string | null;
  deedOfTrustInstrument: string | null;
  nodRecordedDate: string | null;
  nodInstrument: string | null;
  amountOwing: number | null;
  amountOwingAsOf: string | null;
  judgmentAmount: number | null;
  defaultReason: string | null;
  loanType: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  sourceId: string | null;
  sourceUrl: string | null;
  sourceRef: string | null;
  internalNotes: string | null;
};

export type PartyValues = { role: PartyRole; name: string; isPublic: boolean };

export type ChecklistItem = { key: string; label: string; level: "required" | "recommended"; ok: boolean };
export type Checklist = { canPublish: boolean; missing: string[]; items: ChecklistItem[]; warnings: string[] };

export type ListingEvent = {
  id: string;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  note: string | null;
  changedBy: string | null;
  changedAt: string;
};

export type PropertyDetail = PropertyValues & {
  id: string;
  state: string;
  countyId: number;
  county: { id: number; name: string; defaultTz: TimeZone };
};

export type ListingDetail = {
  listing: ListingValues & {
    id: string;
    propertyId: string;
    published: boolean;
    publishedAt: string | null;
    capturedAt: string;
    lastVerifiedAt: string;
    updatedAt: string;
  };
  property: PropertyDetail;
  parties: (PartyValues & { id: string })[];
  source: { id: string; name: string; website: string };
  capturedBy: { id: string; name: string };
  publishedBy: { id: string; name: string } | null;
  badges: Badge[];
  counts: { documents: number; photos: number };
  checklist: Checklist;
  events: ListingEvent[];
};

export type PropertyMatch = {
  reason: "parcel" | "address" | "similar";
  similarity?: number;
  property: PropertyDetail;
  listings: { id: string; listingType: ListingType; saleType: SaleType; status: ListingStatus; saleDate: string | null }[];
};

type SavePayload = {
  propertyId?: string;
  confirmDifferentProperty?: boolean;
  property: PropertyValues;
  listing: ListingValues;
  parties: PartyValues[];
};

export type ListingFilters = Partial<{
  listingType: string;
  saleType: string;
  status: string;
  countyIds: string;
  published: string;
  sourceId: string;
  saleFrom: string;
  saleTo: string;
  flag: string;
  q: string;
  page: string;
}>;

const json = (method: string, body?: unknown): RequestInit => ({ method, body: body ? JSON.stringify(body) : undefined });

export const listingsApi = {
  lookups: () => api<Lookups>("/lookups"),

  list: (filters: ListingFilters) => {
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);
    return api<{ total: number; page: number; pageSize: number; items: ListingRow[] }>(`/listings?${qs}`);
  },

  get: (id: string) => api<ListingDetail>(`/listings/${id}`),
  create: (payload: SavePayload) => api<ListingDetail>("/listings", json("POST", payload)),
  update: (id: string, payload: SavePayload) => api<ListingDetail>(`/listings/${id}`, json("PUT", payload)),

  checklist: (draft: Omit<SavePayload, "confirmDifferentProperty"> & { listingId?: string }) =>
    api<Checklist>("/listings/checklist", json("POST", draft)),

  verify: (id: string) => api<{ lastVerifiedAt: string }>(`/listings/${id}/verify`, json("POST")),
  setStatus: (id: string, status: ListingStatus, note?: string) =>
    api<ListingDetail>(`/listings/${id}/status`, json("PATCH", { status, note })),
  publish: async (id: string): Promise<ListingDetail> => {
    try {
      return await api<ListingDetail>(`/listings/${id}/publish`, json("POST"));
    } catch (e) {
      // Admin only: the one missing item is the notice document, which some sources don't put online. Ask before waiving it.
      if (e instanceof ApiError && e.status === 422 && e.data.overridable === true) {
        const ok = window.confirm("This listing has no notice document attached, and the source doesn't provide one online.\n\nPublish it anyway? This is recorded in the listing's history.");
        if (!ok) throw new Error("Not published.");
        return api<ListingDetail>(`/listings/${id}/publish`, json("POST", { allowWithoutNotice: true }));
      }
      throw e;
    }
  },
  unpublish: (id: string) => api<ListingDetail>(`/listings/${id}/unpublish`, json("POST")),

  match: (params: { countyId: number; parcel?: string; address?: string; excludePropertyId?: string }) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]),
    );
    return api<{ matches: PropertyMatch[] }>(`/properties/match?${qs}`);
  },

  property: (id: string) => api<PropertyPage>(`/properties/${id}`),

  remove: (id: string) => api<{ deleted: boolean }>(`/listings/${id}`, json("DELETE")),

  // ---------- documents (per listing) + photos (per property) ----------

  documents: (listingId: string) => api<{ documents: DocumentRow[] }>(`/listings/${listingId}/documents`),
  uploadDocuments: (listingId: string, files: File[], type: DocumentType) => {
    const body = new FormData();
    files.forEach((f) => body.append("files", f));
    body.append("type", type);
    return api<{ documents: DocumentRow[] }>(`/listings/${listingId}/documents`, { method: "POST", body });
  },
  updateDocument: (id: string, patch: Partial<Pick<DocumentRow, "type" | "isPublic" | "recordedDate" | "instrumentNumber">>) =>
    api<{ documents: DocumentRow[] }>(`/documents/${id}`, json("PATCH", patch)),
  deleteDocument: (id: string) => api<{ documents: DocumentRow[] }>(`/documents/${id}`, json("DELETE")),

  photos: (propertyId: string) => api<{ photos: PhotoRow[] }>(`/properties/${propertyId}/photos`),
  uploadPhotos: (propertyId: string, files: File[]) => {
    const body = new FormData();
    files.forEach((f) => body.append("files", f));
    return api<{ photos: PhotoRow[] }>(`/properties/${propertyId}/photos`, { method: "POST", body });
  },
  reorderPhotos: (propertyId: string, ids: string[]) =>
    api<{ photos: PhotoRow[] }>(`/properties/${propertyId}/photos/order`, json("PATCH", { ids })),
  updatePhoto: (id: string, caption: string | null) => api<{ photos: PhotoRow[] }>(`/photos/${id}`, json("PATCH", { caption })),
  deletePhoto: (id: string) => api<{ photos: PhotoRow[] }>(`/photos/${id}`, json("DELETE")),

  // ---------- sources (spec 9.4) ----------

  sources: () => api<{ sources: SourceRow[] }>("/sources"),
  saveSource: (id: string | null, data: SourceInput) =>
    id ? api<{ source: SourceRow }>(`/sources/${id}`, json("PUT", data)) : api<{ source: SourceRow }>("/sources", json("POST", data)),
};

/** Section 7: suggested status for the source's own wording (first rule that matches). */
export function suggestStatus(raw: string | null, rules: StatusSuggestion[]) {
  const text = raw?.trim().toLowerCase();
  if (!text) return null;
  return rules.find((r) => r.match.some((m) => text.includes(m))) ?? null;
}

// ---------- documents, photos, property page, sources ----------

export const DOCUMENT_TYPE_LABELS = {
  notice_of_default: "Notice of default",
  notice_of_trustee_sale: "Notice of trustee sale",
  sheriff_notice: "Sheriff notice",
  court_document: "Court document",
  tax_deed_list: "Tax deed list",
  trustees_deed: "Trustee’s deed",
  listing_sheet: "Listing sheet",
  other: "Other",
} as const;
export type DocumentType = keyof typeof DOCUMENT_TYPE_LABELS;

export type DocumentRow = {
  id: string;
  type: DocumentType;
  filename: string;
  mime: string;
  sizeBytes: number;
  recordedDate: string | null;
  instrumentNumber: string | null;
  isPublic: boolean;
  createdAt: string;
  uploadedBy: string | null;
  /** PDFs only: null while extracting, 0 when no text was found (a scan). */
  textLength?: number | null;
};

export type PhotoRow = { id: string; caption: string | null; sortOrder: number };

export const photoUrl = (id: string) => `/api/v1/photos/${id}/file`;
export const documentUrl = (id: string) => `/api/v1/documents/${id}/file`;

export type PropertyPage = {
  property: PropertyDetail;
  photos: { id: string; caption: string | null }[];
  listings: {
    id: string;
    listingType: ListingType;
    saleType: SaleType;
    status: ListingStatus;
    sourceStatusRaw: string | null;
    saleDate: string | null;
    saleTime: string | null;
    saleTz: string | null;
    nodRecordedDate: string | null;
    openingBid: number | null;
    listPrice: number | null;
    finalSalePrice: number | null;
    published: boolean;
    createdAt: string;
    source: string;
  }[];
};

export const SOURCE_ROLE_LABELS = {
  listing_source: "Listing source",
  enrichment: "Enrichment",
  partner_only: "Partner only",
  paid_future: "Paid (future)",
} as const;

export type SourceInput = {
  name: string;
  website: string;
  category: string;
  role: keyof typeof SOURCE_ROLE_LABELS;
  feedsListingType: string | null;
  accessMethod: string | null;
  priority: number | null;
  mvp: string | null;
  notes: string | null;
};
export type SourceRow = SourceInput & { id: string; listingCount: number; draftCount: number };

export const formatBytes = (n: number) =>
  n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

// ---------- Pioneer sync (started from the Drafts page) ----------

export type SyncRun = { startedAt: string; finishedAt?: string; ok: boolean; created?: number; updated?: number; unchanged?: number; gone?: number; failed?: unknown[]; error?: string; dryRun?: boolean };
export type SyncStatus = { configured: boolean; running?: boolean; last?: SyncRun | null; log?: string[] };

export const syncApi = {
  status: () => api<SyncStatus>("/sync/pioneer/status"),
  run: () => api<{ configured: boolean; started?: boolean; alreadyRunning?: boolean }>("/sync/pioneer/run", { method: "POST" }),
};
