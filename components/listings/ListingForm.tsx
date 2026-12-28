"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import {
  AUCTION_FORMAT_LABELS,
  formatDateTime,
  formatSale,
  LISTING_TYPE_LABELS,
  listingsApi,
  OCCUPANCY_LABELS,
  PARTY_ROLE_LABELS,
  PROPERTY_TYPE_LABELS,
  SALE_TYPE_LABELS,
  STATUS_LABELS,
  suggestStatus,
  TIME_ZONES,
  type Checklist,
  type ListingDetail,
  type ListingType,
  type ListingValues,
  type Lookups,
  type PartyValues,
  type PropertyDetail,
  type PropertyMatch,
  type PropertyValues,
  type SaleType,
} from "@/lib/listings";
import { useAdminUser } from "../admin/AdminSession";
import { PanelLoader } from "../ui/PanelLoader";
import { ConfirmDialog } from "../admin/ConfirmDialog";
import { Plus, Trash } from "../ui/Icons";
import { BoolField, MaybeGroup, NumberField, Section, SelectField, TextArea, TextField } from "./fields";
import { ListingSidebar } from "./ListingSidebar";
import { MediaManager } from "./MediaManager";
import { Select, optionsFrom } from "../admin/Select";

const EMPTY_PROPERTY: PropertyValues = {
  addressStreet: null, city: null, zip: null, countyId: null, parcelNumber: null, legalDescription: null,
  latitude: null, longitude: null, propertyType: null, beds: null, baths: null, sqft: null, lotAcres: null,
  yearBuilt: null, assessedValue: null, assessedYear: null, ownerOfRecord: null, occupancy: "unknown", description: null,
};

const EMPTY_LISTING: ListingValues = {
  listingType: "defaulted_auction", saleType: "trustee_sale", status: "active", sourceStatusRaw: null,
  saleDate: null, saleTime: null, saleTz: null, saleLocation: null, auctionFormat: "in_person",
  openingBid: null, openingBidNote: null, listPrice: null, reservePrice: null, buyerPremium: null, paymentTerms: null,
  financingAvailable: null, redemptionPeriod: "None", finalSalePrice: null, fileNumber: null, caseNumber: null,
  sheriffCaseNumber: null, court: null, deedOfTrustDate: null, deedOfTrustInstrument: null, nodRecordedDate: null,
  nodInstrument: null, amountOwing: null, amountOwingAsOf: null, judgmentAmount: null, defaultReason: null,
  loanType: null, contactName: null, contactPhone: null, contactEmail: null, sourceId: null, sourceUrl: null,
  sourceRef: null, internalNotes: null,
};

const SECTIONS = ["Type & source", "Property match", "Sale details", "Loan & legal", "Property facts", "Photos & documents", "Contact", "Admin"];

function propertyValues(p: PropertyDetail): PropertyValues {
  const out = { ...EMPTY_PROPERTY };
  for (const key of Object.keys(EMPTY_PROPERTY) as (keyof PropertyValues)[]) {
    (out as Record<string, unknown>)[key] = p[key] ?? null;
  }
  out.occupancy = p.occupancy ?? "unknown";
  return out;
}

function listingValues(l: ListingDetail["listing"]): ListingValues {
  const out = { ...EMPTY_LISTING };
  for (const key of Object.keys(EMPTY_LISTING) as (keyof ListingValues)[]) {
    (out as Record<string, unknown>)[key] = l[key] ?? null;
  }
  return out;
}

export function ListingForm({ listingId }: { listingId?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const user = useAdminUser();
  const canPublish = user?.staffRole === "admin" || user?.staffRole === "reviewer";

  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [detail, setDetail] = useState<ListingDetail | null>(null);
  const [property, setProperty] = useState<PropertyValues>(EMPTY_PROPERTY);
  const [listing, setListing] = useState<ListingValues>(EMPTY_LISTING);
  const [parties, setParties] = useState<PartyValues[]>([]);
  /** Existing property the listing belongs to (always set when editing; set on create via "Add listing to this property"). */
  const [attachedId, setAttachedId] = useState<string | null>(null);
  const [confirmDifferent, setConfirmDifferent] = useState(false);
  const [matches, setMatches] = useState<PropertyMatch[]>([]);
  const [checklist, setChecklist] = useState<Checklist | null>(null);
  const [open, setOpen] = useState<Set<number>>(new Set([1, 2, 3, 4, 5, 6, 7, 8]));
  const [tzTouched, setTzTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(params.get("saved") ? "Listing saved." : null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [reoPrompt, setReoPrompt] = useState(params.get("reo") === "1");
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** Bumped after uploads so the checklist re-counts documents and photos. */
  const [mediaVersion, setMediaVersion] = useState(0);
  const topRef = useRef<HTMLDivElement>(null);

  const rules = lookups?.rules;
  const county = lookups?.counties.find((c) => c.id === property.countyId) ?? null;
  const suggestion = rules ? suggestStatus(listing.sourceStatusRaw, rules.statusSuggestions) : null;
  const snapshot = JSON.stringify({ property, listing, parties });
  const dirty = savedSnapshot !== null && snapshot !== savedSnapshot;
  /** New forms: set once prefill has finished, so the starting values count as "nothing typed yet". */
  const [baselinePending, setBaselinePending] = useState(false);
  useEffect(() => {
    if (!baselinePending) return;
    setSavedSnapshot(snapshot);
    setBaselinePending(false);
  }, [baselinePending, snapshot]);
  useUnsavedChangesGuard(dirty && !saving);

  // ---------- load ----------

  function applyDetail(d: ListingDetail) {
    setDetail(d);
    const p = propertyValues(d.property);
    const l = listingValues(d.listing);
    const ps = d.parties.map(({ role, name, isPublic }) => ({ role, name, isPublic }));
    setProperty(p);
    setListing(l);
    setParties(ps);
    setAttachedId(d.property.id);
    setTzTouched(true);
    setSavedSnapshot(JSON.stringify({ property: p, listing: l, parties: ps }));
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const lk = await listingsApi.lookups();
        if (cancelled) return;
        setLookups(lk);

        if (listingId) {
          const d = await listingsApi.get(listingId);
          if (!cancelled) applyDetail(d);
          return;
        }

        const from = params.get("from");
        const propertyId = params.get("propertyId");
        if (from) {
          // "Duplicate as new listing": same property, copy of the listing's data, back to an active draft.
          const d = await listingsApi.get(from);
          if (cancelled) return;
          setProperty(propertyValues(d.property));
          setListing({ ...listingValues(d.listing), status: "active", sourceStatusRaw: null, finalSalePrice: null });
          setParties(d.parties.map(({ role, name, isPublic }) => ({ role, name, isPublic })));
          setAttachedId(d.property.id);
          setTzTouched(true);
        } else if (propertyId) {
          const { property: p } = await listingsApi.property(propertyId);
          if (cancelled) return;
          setProperty(propertyValues(p));
          setAttachedId(p.id);
          const lt = params.get("listingType") as ListingType | null;
          const st = params.get("saleType") as SaleType | null;
          setListing((l) => {
            let next: ListingValues = { ...l, saleTz: p.county.defaultTz };
            if (lt && lt in LISTING_TYPE_LABELS) next = { ...next, listingType: lt };
            if (st && st in SALE_TYPE_LABELS) next = withSaleTypeDefaults(next, st, lk);
            return next;
          });
        }
        if (!cancelled) setBaselinePending(true);
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : "Could not load");
      }
    })();
    return () => {
      cancelled = true;
    };
    // Loads once per listing; query params only matter on the first load.
  }, [listingId]);

  // ---------- live duplicate check (spec section 8) ----------

  useEffect(() => {
    if (!property.countyId || (attachedId && !listingId)) {
      setMatches([]);
      return;
    }
    const address = property.addressStreet ?? "";
    if (!property.parcelNumber && address.trim().length < 4) {
      setMatches([]);
      return;
    }
    const t = setTimeout(() => {
      listingsApi
        .match({
          countyId: property.countyId!,
          parcel: property.parcelNumber ?? undefined,
          address: address || undefined,
          excludePropertyId: listingId ? attachedId ?? undefined : undefined,
        })
        .then((r) => setMatches(r.matches))
        .catch(() => setMatches([]));
    }, 450);
    return () => clearTimeout(t);
  }, [property.countyId, property.parcelNumber, property.addressStreet, attachedId, listingId]);

  // ---------- live publish checklist ----------

  useEffect(() => {
    if (!lookups) return;
    const t = setTimeout(() => {
      listingsApi
        .checklist({ property, listing, parties, listingId, propertyId: attachedId ?? undefined })
        .then(setChecklist)
        .catch(() => undefined);
    }, 400);
    return () => clearTimeout(t);
    // snapshot covers property, listing and parties.
  }, [snapshot, attachedId, lookups, mediaVersion]);

  // ---------- field helpers ----------

  const setP = <K extends keyof PropertyValues>(key: K, value: PropertyValues[K]) => setProperty((p) => ({ ...p, [key]: value }));
  const setL = <K extends keyof ListingValues>(key: K, value: ListingValues[K]) => setListing((l) => ({ ...l, [key]: value }));

  function setCounty(id: number | null) {
    setP("countyId", id);
    const c = lookups?.counties.find((x) => x.id === id);
    // Section 8: sale_tz defaults to the county's zone until someone picks one by hand.
    if (c && (!tzTouched || !listing.saleTz)) setL("saleTz", c.defaultTz);
  }

  function setListingType(lt: ListingType) {
    setListing((l) => {
      const allowed = rules?.saleTypesByListingType[lt] ?? [];
      const next = { ...l, listingType: lt };
      return allowed.includes(l.saleType) || !lookups ? next : withSaleTypeDefaults(next, allowed[0], lookups);
    });
  }

  function setSaleType(st: SaleType) {
    if (lookups) setListing((l) => withSaleTypeDefaults(l, st, lookups));
  }

  function attach(m: PropertyMatch) {
    setAttachedId(m.property.id);
    setProperty(propertyValues(m.property));
    setMatches([]);
    setConfirmDifferent(false);
    if (!tzTouched) setL("saleTz", m.property.county.defaultTz);
  }

  /** Where a publish-checklist item lives: section, field id and (if any) the fold-away group it's in. */
  function jumpTarget(key: string): { section: number; id: string; group?: string } | null {
    const l = listing;
    const p = property;
    switch (key) {
      case "listing_type": return { section: 1, id: "f-listingType" };
      case "sale_type": return { section: 1, id: "f-saleType" };
      case "source": return { section: 1, id: l.sourceId ? "f-sourceUrl" : "f-sourceId" };
      case "address_street": return { section: 2, id: "f-addressStreet" };
      case "city": return { section: 2, id: "f-city" };
      case "zip": return { section: 2, id: "f-zip" };
      case "county": return { section: 2, id: "f-countyId" };
      case "parcel_number": return { section: 2, id: "f-parcelNumber" };
      case "sale_date": return { section: 3, id: "f-saleDate", group: "Auction" };
      case "sale_time": return { section: 3, id: l.saleTime ? "f-saleTz" : "f-saleTime", group: "Auction" };
      case "auction_format": return { section: 3, id: "f-auctionFormat", group: "Auction" };
      case "sale_location": return { section: 3, id: "f-saleLocation", group: "Auction" };
      case "list_price": return { section: 3, id: "f-listPrice", group: "Price" };
      case "reference":
        if (l.saleType === "sheriff_sale") return { section: 4, id: "f-caseNumber", group: "Court" };
        if (l.saleType === "tax_deed") return { section: 2, id: "f-parcelNumber" };
        return { section: 4, id: "f-fileNumber", group: "Trustee & loan" };
      case "trustee": return { section: 4, id: "f-parties" };
      case "court_case": return { section: 4, id: l.court ? "f-caseNumber" : "f-court", group: "Court" };
      case "amount_owing": return { section: 4, id: l.amountOwing === null ? "f-amountOwing" : "f-amountOwingAsOf", group: "Trustee & loan" };
      case "legal_description": return { section: 5, id: "f-legalDescription" };
      case "facts": {
        const first = (["propertyType", "beds", "baths", "sqft"] as const).find((k) => p[k] === null) ?? "propertyType";
        return { section: 5, id: `f-${first}` };
      }
      case "documents": return { section: 6, id: "f-documents" };
      case "photos": return { section: 6, id: "f-photos" };
      case "contact": return { section: 7, id: l.contactName ? (l.contactPhone ? "f-contactEmail" : "f-contactPhone") : "f-contactName" };
      default: return null;
    }
  }

  /** Publish checklist click: open the section (and fold-away group), scroll to the field, focus and flash it. */
  function jumpTo(key: string) {
    const target = jumpTarget(key);
    if (!target) return;
    setOpen((s) => new Set(s).add(target.section));
    const attempt = (tries: number) => {
      const el = document.getElementById(target.id);
      if (!el) {
        if (target.group && tries === 0) {
          (document.querySelector(`[data-group="${target.group}"]`) as HTMLElement | null)?.click();
        }
        if (tries < 6) requestAnimationFrame(() => attempt(tries + 1));
        else document.getElementById(`section-${target.section}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
        el.focus({ preventScroll: true });
      }
      const box = el.closest("label") ?? el;
      box.classList.remove("jump-flash");
      void (box as HTMLElement).offsetWidth; // restart the animation on repeat clicks
      box.classList.add("jump-flash");
      setTimeout(() => box.classList.remove("jump-flash"), 1700);
    };
    requestAnimationFrame(() => attempt(0));
  }

  const toggle = (n: number) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });

  // ---------- save / publish ----------

  /** Saves the form; resolves true when it worked. */
  async function save(): Promise<boolean> {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        property,
        listing,
        parties: parties.filter((p) => p.name.trim()),
        ...(listingId ? {} : { propertyId: attachedId ?? undefined, confirmDifferentProperty: confirmDifferent }),
      };
      const res = listingId ? await listingsApi.update(listingId, payload) : await listingsApi.create(payload);
      const askReo = !!suggestion?.promptForeclosure && listing.status === "sold";
      if (listingId) {
        applyDetail(res);
        setNotice("Changes saved.");
        if (askReo) setReoPrompt(true);
      } else {
        setSavedSnapshot(snapshot); // nothing left unsaved, so the redirect isn't blocked
        router.replace(`/listings/${res.listing.id}?saved=1${askReo ? "&reo=1" : ""}`);
      }
      return true;
    } catch (e) {
      if (e instanceof ApiError && Array.isArray(e.data.matches)) {
        setMatches(e.data.matches as PropertyMatch[]);
        setOpen((s) => new Set(s).add(2));
      }
      setError(e instanceof Error ? e.message : "Could not save");
      topRef.current?.scrollIntoView({ behavior: "smooth" });
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function run(label: string, action: () => Promise<ListingDetail | unknown>) {
    if (!listingId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      const fresh = await listingsApi.get(listingId);
      // Keep anything typed but not yet saved; only refresh the listing's status and history.
      if (dirty) setDetail(fresh);
      else applyDetail(fresh);
      setNotice(label);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
      topRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }

  // ---------- render ----------

  const saleTypeOptions = useMemo(
    () => (rules?.saleTypesByListingType[listing.listingType] ?? []).map((s) => [s, SALE_TYPE_LABELS[s]] as [string, string]),
    [rules, listing.listingType],
  );

  if (loadError) return <p className="border-l-2 border-terracotta pl-3 text-sm text-terracotta">{loadError}</p>;
  if (!lookups || (listingId && !detail)) return <PanelLoader />;

  const isAuction = listing.listingType === "defaulted_auction";
  const auctionish = isAuction || listing.saleType === "online_auction";
  const priced = listing.listingType !== "defaulted_auction";
  const st = listing.saleType;
  const source = lookups.sources.find((s) => s.id === listing.sourceId);

  return (
    <div ref={topRef} className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        {notice && <p className="mb-4 border-l-2 border-ink bg-paper px-3 py-2 text-sm">{notice}</p>}
        {error && (
          <p role="alert" className="mb-4 border-l-2 border-terracotta px-3 py-2 text-sm text-terracotta">
            {error}
          </p>
        )}
        {detail?.badges.map((b) => (
          <p key={b} className="mb-2 inline-block bg-terracotta px-2 py-1 text-xs text-cream">
            {b === "needs_recheck" ? "Needs re-check: not verified recently" : "Sale date passed but the listing is still active"}
          </p>
        ))}

        {/* 1 */}
        <Section n={1} title={SECTIONS[0]} open={open.has(1)} onToggle={() => toggle(1)} summary={`${LISTING_TYPE_LABELS[listing.listingType]} · ${source?.name ?? "No source"}`}>
          <div className="grid gap-5 md:grid-cols-2">
            <SelectField id="f-listingType" label="Listing type" value={listing.listingType} onChange={(v) => v && setListingType(v as ListingType)} options={LISTING_TYPE_LABELS} />
            <SelectField id="f-saleType" label="Sale type" value={listing.saleType} onChange={(v) => v && setSaleType(v as SaleType)} options={saleTypeOptions} />
            <SelectField
              id="f-sourceId"
              label="Source"
              value={listing.sourceId}
              empty="Choose where this came from"
              onChange={(v) => {
                setL("sourceId", v);
                const s = lookups.sources.find((x) => x.id === v);
                if (s && !listing.sourceUrl) setL("sourceUrl", s.website);
              }}
              options={lookups.sources.map((s) => [s.id, s.role === "listing_source" ? s.name : `${s.name} (${s.role.replace("_", " ")})`])}
              hint={source?.notes ? `Usually has: ${source.notes}` : undefined}
            />
            <TextField id="f-sourceUrl" label="Source URL" value={listing.sourceUrl} onChange={(v) => setL("sourceUrl", v)} placeholder="https://…" hint="The exact page or PDF you copied from." />
            <TextField id="f-sourceRef" label="Source reference" value={listing.sourceRef} onChange={(v) => setL("sourceRef", v)} hint="File, case or parcel number used to find it again at the source." />
            <TextField id="f-sourceStatusRaw" label="Status at the source (exact wording)" value={listing.sourceStatusRaw} onChange={(v) => setL("sourceStatusRaw", v)} placeholder="e.g. Bankruptcy Hold" />
          </div>
          {suggestion && (
            <div className="mt-4 flex flex-wrap items-center gap-3 border border-ink/30 bg-paper px-4 py-3 text-sm">
              <span>
                {suggestion.status ? (
                  <>
                    Suggested status: <strong>{STATUS_LABELS[suggestion.status]}</strong>.{" "}
                  </>
                ) : null}
                <span className="text-muted">{suggestion.followUp}</span>
              </span>
              {suggestion.status && suggestion.status !== listing.status && (
                <button type="button" onClick={() => setL("status", suggestion.status!)} className="btn-line py-1.5 text-xs">
                  Set to {STATUS_LABELS[suggestion.status]}
                </button>
              )}
              {suggestion.bidNote && listing.openingBidNote !== listing.sourceStatusRaw && (
                <button
                  type="button"
                  onClick={() => setListing((l) => ({ ...l, openingBid: null, openingBidNote: l.sourceStatusRaw }))}
                  className="btn-line py-1.5 text-xs"
                >
                  Use as bid note
                </button>
              )}
            </div>
          )}
        </Section>

        {/* 2 */}
        <Section
          n={2}
          title={SECTIONS[1]}
          open={open.has(2)}
          onToggle={() => toggle(2)}
          summary={[property.addressStreet, property.city, county?.name].filter(Boolean).join(", ")}
        >
          {attachedId && !listingId && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-ink bg-paper px-4 py-3 text-sm">
              <span>
                Adding a listing to an <strong>existing property</strong>. Edits below update that property.
              </span>
              <button type="button" onClick={() => setAttachedId(null)} className="text-xs text-muted underline underline-offset-4 hover:text-ink">
                Use a new property instead
              </button>
            </div>
          )}
          <div className="grid gap-5 md:grid-cols-2">
            <SelectField
              id="f-countyId"
              label="County"
              value={property.countyId === null ? null : String(property.countyId)}
              onChange={(v) => setCounty(v ? Number(v) : null)}
              empty="Choose a county"
              options={lookups.counties.map((c) => [String(c.id), `${c.name} (${TIME_ZONES[c.defaultTz].short})`])}
              hint="Pick from the list; sources often misspell county names."
            />
            <TextField id="f-parcelNumber" label="Parcel number" value={property.parcelNumber} onChange={(v) => setP("parcelNumber", v)} placeholder="e.g. R0406020075" hint="The main way duplicates are found." />
            <TextField id="f-addressStreet" label="Street address" value={property.addressStreet} onChange={(v) => setP("addressStreet", v)} wide placeholder="e.g. 401 E 52nd St" hint="Notices say an address “may be associated”; the legal description is binding." />
            <TextField id="f-city" label="City" value={property.city} onChange={(v) => setP("city", v)} />
            <TextField id="f-zip" label="ZIP" value={property.zip} onChange={(v) => setP("zip", v)} placeholder="83702 or 83702-1234" />
          </div>

          {matches.length > 0 && (
            <div className="mt-6 border border-terracotta">
              <p className="border-b border-terracotta bg-terracotta px-4 py-2 text-sm text-cream">
                {listingId ? "Other properties look similar" : "This may already be in FOREAI"}
              </p>
              <ul>
                {matches.map((m) => (
                  <li key={m.property.id} className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/15 px-4 py-3 last:border-0">
                    <div className="text-sm">
                      <p className="font-display text-base">
                        {m.property.addressStreet ?? "No street address"}, {m.property.city ?? "—"} · {m.property.county.name}
                      </p>
                      <p className="text-xs text-muted">
                        {m.reason === "parcel" ? `Same parcel ${m.property.parcelNumber}` : m.reason === "address" ? "Same address" : `Similar address (${Math.round((m.similarity ?? 0) * 100)}% match)`}
                        {" · "}
                        {m.listings.length ? m.listings.map((l) => `${SALE_TYPE_LABELS[l.saleType]} (${STATUS_LABELS[l.status]}${l.saleDate ? `, ${l.saleDate}` : ""})`).join("; ") : "no listings"}
                      </p>
                    </div>
                    {!listingId && (
                      <button type="button" onClick={() => attach(m)} className="btn-ink py-2 text-xs">
                        Add listing to this property
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {!listingId && !matches.some((m) => m.reason === "parcel") && (
                <label className="flex items-center gap-2 border-t border-ink/15 bg-paper px-4 py-3 text-sm">
                  <input type="checkbox" checked={confirmDifferent} onChange={(e) => setConfirmDifferent(e.target.checked)} className="h-4 w-4 accent-terracotta" />
                  This is a different property
                </label>
              )}
            </div>
          )}
        </Section>

        {/* 3 */}
        <Section
          n={3}
          title={SECTIONS[2]}
          open={open.has(3)}
          onToggle={() => toggle(3)}
          summary={auctionish ? formatSale(listing.saleDate, listing.saleTime, listing.saleTz) : undefined}
        >
          <div className="space-y-6">
            <MaybeGroup applies={auctionish} title="Auction">
              <TextField id="f-saleDate" label="Sale date" type="date" value={listing.saleDate} onChange={(v) => setL("saleDate", v)} />
              <div className="grid grid-cols-2 gap-3">
                <TextField id="f-saleTime" label="Sale time (local)" type="time" value={listing.saleTime} onChange={(v) => setL("saleTime", v)} />
                <SelectField
                  id="f-saleTz"
                  label="Time zone"
                  value={listing.saleTz}
                  empty="—"
                  onChange={(v) => {
                    setTzTouched(true);
                    setL("saleTz", v as ListingValues["saleTz"]);
                  }}
                  options={Object.entries(TIME_ZONES).map(([k, v]) => [k, v.short])}
                  hint={county ? `${county.name} is usually ${TIME_ZONES[county.defaultTz].short}` : undefined}
                />
              </div>
              <SelectField
                id="f-auctionFormat"
                label="Auction format"
                value={listing.auctionFormat}
                onChange={(v) => v && setL("auctionFormat", v as ListingValues["auctionFormat"])}
                options={AUCTION_FORMAT_LABELS}
                hint={st === "tax_deed" ? "No default for tax deeds: Ada ran online in 2026, Canyon is in person." : undefined}
              />
              <TextField id="f-saleLocation" label="Sale location" value={listing.saleLocation} onChange={(v) => setL("saleLocation", v)} placeholder="e.g. Ada County Courthouse, 200 W Front St, Boise, ID 83702" />
              <NumberField id="f-openingBid" label="Opening bid" money value={listing.openingBid} onChange={(v) => setL("openingBid", v)} hint="Leave empty if the source says N/A or TBD. Never enter 0 for unknown." />
              <TextField id="f-openingBidNote" label="Opening bid note" value={listing.openingBidNote} onChange={(v) => setL("openingBidNote", v)} placeholder="e.g. TBD, N/A, Credit bid" />
              <TextField id="f-buyerPremium" label="Buyer’s premium" value={listing.buyerPremium} onChange={(v) => setL("buyerPremium", v)} placeholder="e.g. No buyer’s premium, 5%" />
              <NumberField id="f-reservePrice" label="Reserve price" money value={listing.reservePrice} onChange={(v) => setL("reservePrice", v)} />
            </MaybeGroup>

            <MaybeGroup applies={priced} title="Price">
              <NumberField id="f-listPrice" label="List price" money value={listing.listPrice} onChange={(v) => setL("listPrice", v)} placeholder="" />
              <BoolField id="f-financingAvailable" label="Financing available" value={listing.financingAvailable} onChange={(v) => setL("financingAvailable", v)} />
            </MaybeGroup>

            <div className="grid gap-5 md:grid-cols-2">
              <TextField id="f-paymentTerms" label="Payment terms" value={listing.paymentTerms} onChange={(v) => setL("paymentTerms", v)} placeholder="e.g. Cashier’s check at sale" />
              <TextField
                id="f-redemptionPeriod"
                label="Redemption period"
                value={listing.redemptionPeriod}
                onChange={(v) => setL("redemptionPeriod", v)}
                hint={rules?.redemptionDefaults[st] ? `Default for ${SALE_TYPE_LABELS[st]}: ${rules.redemptionDefaults[st]}` : undefined}
              />
            </div>
          </div>
        </Section>

        {/* 4 */}
        <Section n={4} title={SECTIONS[3]} open={open.has(4)} onToggle={() => toggle(4)} summary={[listing.fileNumber, listing.caseNumber].filter(Boolean).join(" · ") || undefined}>
          <div className="space-y-6">
            <MaybeGroup applies={st === "trustee_sale" || st === "online_auction"} title="Trustee & loan">
              <TextField id="f-fileNumber" label="File / TS number" value={listing.fileNumber} onChange={(v) => setL("fileNumber", v)} placeholder="e.g. PLTS104438" />
              <TextField id="f-loanType" label="Loan type" value={listing.loanType} onChange={(v) => setL("loanType", v)} placeholder="e.g. Conventional, FHA, VA" />
              <TextField id="f-deedOfTrustDate" label="Deed of trust date" type="date" value={listing.deedOfTrustDate} onChange={(v) => setL("deedOfTrustDate", v)} />
              <TextField id="f-deedOfTrustInstrument" label="Deed of trust instrument" value={listing.deedOfTrustInstrument} onChange={(v) => setL("deedOfTrustInstrument", v)} placeholder="e.g. 2022-018654" />
              <TextField id="f-nodRecordedDate" label="Notice of default recorded" type="date" value={listing.nodRecordedDate} onChange={(v) => setL("nodRecordedDate", v)} />
              <TextField id="f-nodInstrument" label="Notice of default instrument" value={listing.nodInstrument} onChange={(v) => setL("nodInstrument", v)} />
              <NumberField id="f-amountOwing" label="Amount owing" money value={listing.amountOwing} onChange={(v) => setL("amountOwing", v)} placeholder="" />
              <TextField id="f-amountOwingAsOf" label="Amount owing as of" type="date" value={listing.amountOwingAsOf} onChange={(v) => setL("amountOwingAsOf", v)} hint="Required when amount owing is filled (usually the NOD date)." />
              <TextArea id="f-defaultReason" label="Default reason" value={listing.defaultReason} onChange={(v) => setL("defaultReason", v)} rows={2} />
            </MaybeGroup>

            <MaybeGroup applies={st === "sheriff_sale"} title="Court">
              <TextField id="f-caseNumber" label="Case number" value={listing.caseNumber} onChange={(v) => setL("caseNumber", v)} placeholder="e.g. CV14-26-03258" />
              <TextField id="f-sheriffCaseNumber" label="Sheriff case number" value={listing.sheriffCaseNumber} onChange={(v) => setL("sheriffCaseNumber", v)} placeholder="e.g. 26-004316" />
              <TextField id="f-court" label="Court" value={listing.court} onChange={(v) => setL("court", v)} placeholder="e.g. Third Judicial District, Canyon County" />
              <NumberField id="f-judgmentAmount" label="Judgment amount" money value={listing.judgmentAmount} onChange={(v) => setL("judgmentAmount", v)} placeholder="" hint="Often not stated in sheriff notices." />
            </MaybeGroup>

            <PartiesEditor parties={parties} onChange={setParties} saleType={st} />
          </div>
        </Section>

        {/* 5 */}
        <Section n={5} title={SECTIONS[4]} open={open.has(5)} onToggle={() => toggle(5)}>
          <div className="grid gap-5 md:grid-cols-2">
            <SelectField id="f-propertyType" label="Property type" value={property.propertyType} onChange={(v) => setP("propertyType", v)} options={PROPERTY_TYPE_LABELS} empty="Unknown" />
            <SelectField id="f-occupancy" label="Occupancy" value={property.occupancy} onChange={(v) => setP("occupancy", v ?? "unknown")} options={OCCUPANCY_LABELS} />
            <div className="grid grid-cols-3 gap-3 md:col-span-2">
              <NumberField id="f-beds" label="Beds" value={property.beds} onChange={(v) => setP("beds", v)} />
              <NumberField id="f-baths" label="Baths" value={property.baths} onChange={(v) => setP("baths", v)} hint="Steps of 0.5" />
              <NumberField id="f-sqft" label="Sq ft (living)" value={property.sqft} onChange={(v) => setP("sqft", v === null ? null : Math.round(v))} />
            </div>
            <NumberField id="f-lotAcres" label="Lot (acres)" value={property.lotAcres} onChange={(v) => setP("lotAcres", v)} />
            <NumberField id="f-yearBuilt" label="Year built" value={property.yearBuilt} onChange={(v) => setP("yearBuilt", v === null ? null : Math.round(v))} />
            <NumberField id="f-assessedValue" label="Assessed value" money value={property.assessedValue} onChange={(v) => setP("assessedValue", v)} placeholder="" />
            <NumberField id="f-assessedYear" label="Assessed year" value={property.assessedYear} onChange={(v) => setP("assessedYear", v === null ? null : Math.round(v))} />
            <TextField id="f-ownerOfRecord" label="Owner of record" value={property.ownerOfRecord} onChange={(v) => setP("ownerOfRecord", v)} wide hint="Admin-only. Never shown on the public site." />
            <TextArea id="f-legalDescription" label="Legal description" value={property.legalDescription} onChange={(v) => setP("legalDescription", v)} hint="e.g. Lot 20, Block 2, Bainbridge Park Subdivision…" />
            <div className="grid grid-cols-2 gap-3 md:col-span-2">
              <NumberField id="f-latitude" label="Latitude" value={property.latitude} onChange={(v) => setP("latitude", v)} />
              <NumberField id="f-longitude" label="Longitude" value={property.longitude} onChange={(v) => setP("longitude", v)} />
            </div>
            <p className="-mt-2 text-xs text-muted md:col-span-2">
              {/* TODO(spec 9.2): automatic "Geocode address" needs a geocoding provider; until then staff look it up. */}
              Take coordinates from the county GIS, or{" "}
              <a
                href={`https://www.openstreetmap.org/search?query=${encodeURIComponent([property.addressStreet, property.city, "ID", property.zip].filter(Boolean).join(", "))}`}
                target="_blank"
                rel="noreferrer"
                className="text-ink underline decoration-terracotta underline-offset-4"
              >
                look up the address on a map ↗
              </a>
            </p>
            <TextArea id="f-description" label="Description (shown to users)" value={property.description} onChange={(v) => setP("description", v)} rows={4} />
          </div>
        </Section>

        {/* 6 */}
        <Section n={6} title={SECTIONS[5]} open={open.has(6)} onToggle={() => toggle(6)}>
          {detail ? (
            <MediaManager
              listingId={detail.listing.id}
              propertyId={detail.property.id}
              saleType={listing.saleType}
              onChange={() => setMediaVersion((v) => v + 1)}
            />
          ) : (
            <p className="border border-dashed border-ink/40 bg-paper/50 px-5 py-6 text-sm text-muted">
              Save the draft first, then add photos and the notice documents here.
            </p>
          )}
        </Section>

        {/* 7 */}
        <Section n={7} title={SECTIONS[6]} open={open.has(7)} onToggle={() => toggle(7)} summary={listing.contactName ?? undefined}>
          <p className="mb-4 text-sm text-muted">The trustee, attorney or listing agent users should contact. Shown on the public listing.</p>
          <div className="grid gap-5 md:grid-cols-3">
            <TextField id="f-contactName" label="Contact name" value={listing.contactName} onChange={(v) => setL("contactName", v)} />
            <TextField id="f-contactPhone" label="Phone" type="tel" value={listing.contactPhone} onChange={(v) => setL("contactPhone", v)} />
            <TextField id="f-contactEmail" label="Email" type="email" value={listing.contactEmail} onChange={(v) => setL("contactEmail", v)} />
          </div>
        </Section>

        {/* 8 */}
        <Section n={8} title={SECTIONS[7]} open={open.has(8)} onToggle={() => toggle(8)} summary={STATUS_LABELS[listing.status]}>
          <div className="grid gap-5 md:grid-cols-2">
            <SelectField id="f-status" label="Status" value={listing.status} onChange={(v) => v && setL("status", v as ListingValues["status"])} options={STATUS_LABELS} />
            {listing.status === "sold" && (
              <NumberField id="f-finalSalePrice" label="Final sale price" money value={listing.finalSalePrice} onChange={(v) => setL("finalSalePrice", v)} placeholder="If known" />
            )}
            <TextArea id="f-internalNotes" label="Internal notes" value={listing.internalNotes} onChange={(v) => setL("internalNotes", v)} hint="Admin-only. Never shown on the public site." />
          </div>

          {detail && (
            <div className="mt-8">
              <p className="label text-[10px] text-muted">History</p>
              {detail.events.length === 0 ? (
                <p className="mt-2 text-sm text-muted">No changes to status, sale date/time, opening bid or list price yet.</p>
              ) : (
                <ul className="mt-2 border-t border-ink/15 text-sm">
                  {detail.events.map((e) => (
                    <li key={e.id} className="flex flex-wrap gap-x-3 border-b border-ink/15 py-2">
                      <span className="w-40 shrink-0 text-xs text-muted">{formatDateTime(e.changedAt)}</span>
                      <span className="label w-28 shrink-0 text-[10px]">{e.field.replace(/_/g, " ")}</span>
                      <span>
                        <span className="text-muted line-through">{e.oldValue ?? "empty"}</span> → {e.newValue ?? "empty"}
                      </span>
                      {e.changedBy && <span className="text-xs text-muted">by {e.changedBy}</span>}
                      {e.note && <span className="w-full text-xs italic text-muted">{e.note}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink pt-4">
          <Link href="/listings" className="label text-[10px] text-muted hover:text-ink">
            ← Back to listings
          </Link>
          <div className="flex items-center gap-5">
            {detail && (
              <Link href={`/properties/${detail.property.id}`} className="label text-[10px] text-ink hover:text-terracotta">
                Property & all its listings →
              </Link>
            )}
            {detail && canPublish && (
              <button type="button" onClick={() => setConfirmDelete(true)} className="label text-[10px] text-terracotta hover:text-terracotta-dark">
                Delete listing
              </button>
            )}
          </div>
        </div>
      </div>

      <ListingSidebar
        checklist={checklist}
        detail={detail}
        dirty={!listingId || dirty}
        saving={saving}
        canPublish={canPublish}
        busy={busy}
        onSave={save}
        onJump={jumpTo}
        onPublish={() => run("Published. It is now live on the website.", () => listingsApi.publish(listingId!))}
        onUnpublish={() => run("Unpublished.", () => listingsApi.unpublish(listingId!))}
        onVerify={async () => {
          // Verifying means "I checked this against the source", so save what was just typed first.
          if (dirty && !(await save())) return;
          run(dirty ? "Saved and marked verified." : "Marked verified.", () => listingsApi.verify(listingId!));
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        kicker="Delete listing"
        title="Delete this listing?"
        confirmLabel="Delete"
        busy={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await listingsApi.remove(listingId!);
            router.replace("/listings");
          } catch (e) {
            setError(e instanceof Error ? e.message : "Could not delete");
            setConfirmDelete(false);
            setBusy(false);
          }
        }}
      >
        It disappears from the panel and the public site. It’s kept in the database and the audit log, so the
        admin can recover it if needed.
      </ConfirmDialog>

      <ConfirmDialog
        open={reoPrompt}
        kicker="Reverted to lender"
        title="Create a Foreclosure (REO) listing for this property?"
        confirmLabel="Create REO listing"
        cancelLabel="Not now"
        onCancel={() => setReoPrompt(false)}
        onConfirm={() => {
          setReoPrompt(false);
          const pid = detail?.property.id ?? attachedId;
          if (pid) router.push(`/listings/new?propertyId=${pid}&listingType=foreclosure&saleType=reo`);
        }}
      >
        The trustee sale ended with the property going back to the lender. It usually comes back on the market as a
        bank-owned listing.
      </ConfirmDialog>
    </div>
  );
}

/** Applies section 8 defaults when the sale type changes (auction format, redemption period). */
function withSaleTypeDefaults(l: ListingValues, st: SaleType, lookups: Lookups): ListingValues {
  const { auctionFormatDefaults, redemptionDefaults } = lookups.rules;
  const knownDefaults = Object.values(redemptionDefaults);
  const format = auctionFormatDefaults[st];
  const redemptionUntouched = !l.redemptionPeriod || knownDefaults.includes(l.redemptionPeriod);
  return {
    ...l,
    saleType: st,
    auctionFormat: format ?? l.auctionFormat,
    redemptionPeriod: redemptionUntouched ? redemptionDefaults[st] ?? null : l.redemptionPeriod,
  };
}

function PartiesEditor({ parties, onChange, saleType }: { parties: PartyValues[]; onChange: (p: PartyValues[]) => void; saleType: SaleType }) {
  const update = (i: number, patch: Partial<PartyValues>) => onChange(parties.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const add = () => {
    const role = saleType === "trustee_sale" && !parties.some((p) => p.role === "trustee") ? "trustee" : saleType === "sheriff_sale" ? "plaintiff" : "lender";
    onChange([...parties, { role, name: "", isPublic: true }]);
  };
  return (
    <div id="f-parties" className="scroll-mt-24">
      <div className="flex items-center justify-between">
        <p className="label text-[10px] text-muted">Parties</p>
        <button type="button" onClick={add} className="flex items-center gap-1 text-xs text-ink hover:text-terracotta">
          <Plus className="h-3.5 w-3.5" /> Add party
        </button>
      </div>
      {parties.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          No parties yet.{saleType === "trustee_sale" ? " A trustee sale needs the trustee before it can be published." : ""}
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {parties.map((p, i) => (
            <li key={i} className="grid grid-cols-[150px_minmax(0,1fr)_auto_auto] items-center gap-2">
              <Select
                variant="filter"
                className="!mt-0 py-2"
                aria-label="Party role"
                value={p.role}
                options={optionsFrom(PARTY_ROLE_LABELS)}
                onChange={(value) => {
                  const role = value as PartyValues["role"];
                  // Borrower and defendant names stay admin-only by default (spec Q3).
                  update(i, { role, isPublic: role === "borrower" || role === "defendant" ? false : p.isPublic });
                }}
              />
              <input
                value={p.name}
                onChange={(e) => update(i, { name: e.target.value })}
                placeholder="e.g. CIBC Bank USA"
                className="border border-ink/40 bg-cream px-3 py-2 text-sm focus:border-terracotta focus:outline-none"
              />
              <label className="flex items-center gap-1.5 whitespace-nowrap text-xs">
                <input type="checkbox" checked={p.isPublic} onChange={(e) => update(i, { isPublic: e.target.checked })} className="accent-terracotta" />
                Public
              </label>
              <button type="button" aria-label="Remove party" onClick={() => onChange(parties.filter((_, j) => j !== i))} className="p-1 text-muted hover:text-terracotta">
                <Trash className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Warns before unsaved edits are lost: on reload / closing the tab (browser prompt) and on
 * clicking any link inside the panel (confirm dialog).
 */
function useUnsavedChangesGuard(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.pathname === window.location.pathname) return; // same page (e.g. #anchors)
      if (!window.confirm("You have unsaved changes on this listing. Leave without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [active]);
}
