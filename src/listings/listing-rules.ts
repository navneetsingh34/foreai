// Business rules from the FOREAI Admin Panel Data Spec v1.0, sections 6–8. Served to the admin panel
// through GET /lookups so the form and the API apply the same rules.

import { todayInIdaho } from './values';

export const LISTING_TYPES = ['defaulted_auction', 'foreclosure', 'open_for_sale'] as const;
export const SALE_TYPES = ['trustee_sale', 'sheriff_sale', 'tax_deed', 'reo', 'online_auction', 'open_market'] as const;
export const LISTING_STATUSES = ['active', 'on_hold', 'under_offer', 'sold', 'withdrawn'] as const;
export const AUCTION_FORMATS = ['in_person', 'online', 'not_applicable'] as const;
export const PROPERTY_TYPES = [
  'single_family', 'condo_townhome', 'multi_family', 'manufactured', 'land', 'commercial', 'other',
] as const;
export const OCCUPANCIES = ['occupied', 'vacant', 'unknown'] as const;
export const PARTY_ROLES = [
  'borrower', 'lender', 'trustee', 'plaintiff', 'defendant', 'attorney', 'listing_agent',
] as const;
export const TIME_ZONES = ['America/Boise', 'America/Los_Angeles'] as const;

export type ListingTypeValue = (typeof LISTING_TYPES)[number];
export type SaleTypeValue = (typeof SALE_TYPES)[number];

/** Section 6: sale types allowed for each listing type. */
export const SALE_TYPES_BY_LISTING_TYPE: Record<ListingTypeValue, SaleTypeValue[]> = {
  defaulted_auction: ['trustee_sale', 'sheriff_sale', 'tax_deed', 'online_auction'],
  foreclosure: ['reo', 'online_auction'],
  open_for_sale: ['open_market'],
};

/** Section 8: auction format default by sale type. tax_deed has none (Ada ran online in 2026, Canyon in person). */
export const AUCTION_FORMAT_DEFAULTS: Record<SaleTypeValue, string | null> = {
  trustee_sale: 'in_person',
  sheriff_sale: 'in_person',
  tax_deed: null,
  reo: 'not_applicable',
  online_auction: 'online',
  open_market: 'not_applicable',
};

/** Section 8: redemption period default by sale type (editable). */
export const REDEMPTION_DEFAULTS: Partial<Record<SaleTypeValue, string>> = {
  sheriff_sale: '6 months after sale (Idaho Code 11-402)',
  trustee_sale: 'None',
  tax_deed: 'Owner may redeem until the property is offered',
};

/**
 * Section 7: suggested platform status for the raw wording at the source. Checked in order;
 * `match` entries are lowercase substrings. status null = no change (bid wording).
 */
export const STATUS_SUGGESTIONS: {
  match: string[];
  status: string | null;
  followUp: string;
  promptForeclosure?: boolean;
  bidNote?: boolean;
}[] = [
  { match: ['under contract', 'pending sale'], status: 'under_offer', followUp: 'Under contract at the source.' },
  { match: ['reverted to lender'], status: 'sold', followUp: 'Create a Foreclosure (REO) listing for this property?', promptForeclosure: true },
  { match: ['bankruptcy'], status: 'on_hold', followUp: 'Re-check monthly.' },
  { match: ['forbearance'], status: 'on_hold', followUp: 'Re-check monthly.' },
  { match: ['cancel'], status: 'withdrawn', followUp: 'Hidden from users.' },
  { match: ['redeemed'], status: 'withdrawn', followUp: 'Hidden from users.' },
  { match: ['third party', 'sold'], status: 'sold', followUp: 'Record the final sale price if known.' },
  { match: ['postponed', 'continued'], status: 'active', followUp: 'Update the sale date; the old date is kept in the history.' },
  { match: ['pending'], status: 'active', followUp: 'Re-check the week of the sale.' },
  { match: ['tbd', 'n/a'], status: null, followUp: 'Leave the opening bid empty and put this wording in the bid note.', bidNote: true },
];

/** Section 8 staleness: days without verification before an active listing needs a re-check. */
const RECHECK_DAYS = { defaulted_auction: 7, other: 30 };

export function listingBadges(l: {
  status: string;
  listingType: string;
  lastVerifiedAt: Date;
  saleDate: string | null;
}): ('needs_recheck' | 'sale_date_passed')[] {
  const badges: ('needs_recheck' | 'sale_date_passed')[] = [];
  if (l.status !== 'active') return badges;
  const days = (Date.now() - l.lastVerifiedAt.getTime()) / 86_400_000;
  const limit = l.listingType === 'defaulted_auction' ? RECHECK_DAYS.defaulted_auction : RECHECK_DAYS.other;
  if (days > limit) badges.push('needs_recheck');
  if (l.saleDate && l.saleDate < todayInIdaho()) badges.push('sale_date_passed');
  return badges;
}

// ---------------------------------------------------------------------------
// Section 6: publish checklist
// ---------------------------------------------------------------------------

/** Loose draft shape: the form's current values (possibly half-filled) plus attachment counts. */
export interface ChecklistDraft {
  property?: Record<string, unknown>;
  listing?: Record<string, unknown>;
  parties?: { role?: unknown; name?: unknown }[];
  photoCount?: number;
  documentCount?: number;
}

export interface ChecklistItem {
  key: string;
  label: string;
  level: 'required' | 'recommended';
  ok: boolean;
}

const has = (v: unknown) => v !== null && v !== undefined && !(typeof v === 'string' && v.trim() === '');

export function publishChecklist(draft: ChecklistDraft) {
  const p = draft.property ?? {};
  const l = draft.listing ?? {};
  const parties = (draft.parties ?? []).filter((x) => has(x?.name));
  const listingType = l.listingType as ListingTypeValue | undefined;
  const saleType = l.saleType as SaleTypeValue | undefined;
  const items: ChecklistItem[] = [];
  const req = (key: string, label: string, ok: boolean) => items.push({ key, label, level: 'required', ok });
  const rec = (key: string, label: string, ok: boolean) => items.push({ key, label, level: 'recommended', ok });

  req('address_street', 'Street address', has(p.addressStreet));
  req('city', 'City', has(p.city));
  req('zip', 'ZIP code', has(p.zip));
  req('county', 'County', has(p.countyId));

  const allowed = listingType ? SALE_TYPES_BY_LISTING_TYPE[listingType] : [];
  req('sale_type', 'Sale type that fits the listing type', !!saleType && allowed.includes(saleType));

  const facts = has(p.propertyType) && has(p.beds) && has(p.baths) && has(p.sqft);

  if (listingType === 'defaulted_auction') {
    rec('parcel_number', 'Parcel number', has(p.parcelNumber));
    rec('legal_description', 'Legal description', has(p.legalDescription));
    req('sale_date', 'Sale date', has(l.saleDate));
    req('sale_time', 'Sale time and time zone', has(l.saleTime) && has(l.saleTz));
    req('auction_format', 'Auction format', has(l.auctionFormat) && l.auctionFormat !== 'not_applicable');
    if (l.auctionFormat === 'in_person') req('sale_location', 'Sale location (in-person sale)', has(l.saleLocation));
    req('reference', 'File, case or parcel number', has(l.fileNumber) || has(l.caseNumber) || has(p.parcelNumber));
    if (saleType === 'trustee_sale') req('trustee', 'Trustee (in Parties)', parties.some((x) => x.role === 'trustee'));
    if (saleType === 'sheriff_sale') req('court_case', 'Court and case number', has(l.court) && has(l.caseNumber));
    rec('amount_owing', 'Amount owing (with as-of date)', has(l.amountOwing) && has(l.amountOwingAsOf));
    rec('facts', 'Property type, beds, baths and sqft', facts);
    req('documents', 'The notice document (upload)', (draft.documentCount ?? 0) >= 1);
  } else if (listingType === 'foreclosure' || listingType === 'open_for_sale') {
    rec('parcel_number', 'Parcel number', has(p.parcelNumber));
    req('list_price', 'List price', has(l.listPrice));
    req('facts', 'Property type, beds, baths and sqft', facts);
    req('photos', 'At least one photo', (draft.photoCount ?? 0) >= 1);
  } else {
    req('listing_type', 'Listing type', false);
  }

  req('source', 'Source and source URL', has(l.sourceId) && has(l.sourceUrl));

  const warnings: string[] = [];
  if (listingType === 'defaulted_auction' && l.status === 'active' && typeof l.saleDate === 'string' && l.saleDate < todayInIdaho()) {
    warnings.push('The sale date has passed but the listing is still active.');
  }

  const missing = items.filter((i) => i.level === 'required' && !i.ok).map((i) => i.label);
  return { canPublish: missing.length === 0, missing, items, warnings };
}
