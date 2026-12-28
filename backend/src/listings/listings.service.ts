import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RequestUser } from '../common/types/request-user.interface';
import { SaveListingDto } from './dto/listing.dto';
import {
  AUCTION_FORMAT_DEFAULTS,
  ChecklistDraft,
  listingBadges,
  publishChecklist,
  REDEMPTION_DEFAULTS,
  SALE_TYPES_BY_LISTING_TYPE,
  STATUS_SUGGESTIONS,
} from './listing-rules';
import { normalizeAddress } from './normalize-address';
import { fromDbDate, fromDbTime, num, todayInIdaho, toDbDate, toDbTime } from './values';

type Tx = Prisma.TransactionClient;

/** Changes to these listing fields are written to listing_events (spec 5.3 / section 8 "History"). */
const TRACKED_FIELDS = ['status', 'saleDate', 'saleTime', 'openingBid', 'listPrice'] as const;

const fullInclude = {
  property: { include: { county: true, _count: { select: { photos: true } } } },
  source: { select: { id: true, name: true, website: true } },
  parties: true,
  capturedBy: { select: { id: true, name: true } },
  publishedBy: { select: { id: true, name: true } },
  events: { orderBy: { changedAt: 'desc' }, include: { changedBy: { select: { name: true } } } },
  _count: { select: { documents: true } },
} satisfies Prisma.ListingInclude;

type FullListing = Prisma.ListingGetPayload<{ include: typeof fullInclude }>;
type PropertyRow = Prisma.PropertyGetPayload<{ include: { county: true } }>;

export interface ListingQuery {
  listingType?: string;
  saleType?: string;
  status?: string;
  countyIds?: number[];
  published?: boolean;
  sourceId?: string;
  saleFrom?: string;
  saleTo?: string;
  flag?: 'needs_recheck' | 'sale_date_passed';
  q?: string;
  page: number;
}

@Injectable()
export class ListingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  // ---------- lookups ----------

  async lookups() {
    const [counties, sources] = await Promise.all([
      this.prisma.county.findMany({ orderBy: [{ isMvp: 'desc' }, { name: 'asc' }] }),
      this.prisma.source.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true, website: true, category: true, role: true, feedsListingType: true, notes: true },
      }),
    ]);
    return {
      counties,
      sources,
      rules: {
        saleTypesByListingType: SALE_TYPES_BY_LISTING_TYPE,
        auctionFormatDefaults: AUCTION_FORMAT_DEFAULTS,
        redemptionDefaults: REDEMPTION_DEFAULTS,
        statusSuggestions: STATUS_SUGGESTIONS,
      },
    };
  }

  // ---------- list ----------

  async list(query: ListingQuery) {
    const where: Prisma.ListingWhereInput = { deletedAt: null, property: { deletedAt: null } };
    if (query.listingType) where.listingType = query.listingType as Prisma.ListingWhereInput['listingType'];
    if (query.saleType) where.saleType = query.saleType as Prisma.ListingWhereInput['saleType'];
    if (query.status) where.status = query.status as Prisma.ListingWhereInput['status'];
    if (query.published !== undefined) where.published = query.published;
    if (query.sourceId) where.sourceId = query.sourceId;
    if (query.countyIds?.length) where.property = { deletedAt: null, countyId: { in: query.countyIds } };
    if (query.saleFrom || query.saleTo) {
      where.saleDate = {
        ...(query.saleFrom ? { gte: toDbDate(query.saleFrom)! } : {}),
        ...(query.saleTo ? { lte: toDbDate(query.saleTo)! } : {}),
      };
    }
    const q = query.q?.trim();
    if (q) {
      const contains = { contains: q, mode: 'insensitive' as const };
      where.OR = [
        { property: { addressStreet: contains } },
        { property: { parcelNumber: contains } },
        { fileNumber: contains },
        { caseNumber: contains },
        { sheriffCaseNumber: contains },
      ];
    }

    const rows = await this.prisma.listing.findMany({
      where,
      take: 2000,
      include: {
        property: { include: { county: true, photos: { orderBy: { sortOrder: 'asc' }, take: 1 } } },
        source: { select: { name: true } },
      },
    });

    let items = rows.map((l) => {
      const saleDate = fromDbDate(l.saleDate);
      return {
        id: l.id,
        propertyId: l.propertyId,
        address: l.property.addressStreet,
        city: l.property.city,
        county: { id: l.property.county.id, name: l.property.county.name },
        photoId: l.property.photos[0]?.id ?? null,
        listingType: l.listingType,
        saleType: l.saleType,
        status: l.status,
        saleDate,
        saleTime: fromDbTime(l.saleTime),
        saleTz: l.saleTz,
        openingBid: num(l.openingBid),
        openingBidNote: l.openingBidNote,
        listPrice: num(l.listPrice),
        published: l.published,
        source: l.source.name,
        lastVerifiedAt: l.lastVerifiedAt,
        updatedAt: l.updatedAt,
        badges: listingBadges({ status: l.status, listingType: l.listingType, lastVerifiedAt: l.lastVerifiedAt, saleDate }),
      };
    });

    if (query.flag) items = items.filter((i) => i.badges.includes(query.flag!));

    // Section 9.1: soonest upcoming sale first, then everything else by most recently updated.
    const today = todayInIdaho();
    items.sort((a, b) => {
      const au = a.saleDate && a.saleDate >= today;
      const bu = b.saleDate && b.saleDate >= today;
      if (au && bu) return a.saleDate!.localeCompare(b.saleDate!);
      if (au !== bu) return au ? -1 : 1;
      return b.updatedAt.getTime() - a.updatedAt.getTime();
    });

    const pageSize = 50;
    const page = Math.max(1, query.page);
    return { total: items.length, page, pageSize, items: items.slice((page - 1) * pageSize, page * pageSize) };
  }

  // ---------- read ----------

  async get(id: string) {
    const listing = await this.prisma.listing.findFirst({ where: { id, deletedAt: null }, include: fullInclude });
    if (!listing) throw new NotFoundException('Listing not found');
    return this.toDetail(listing);
  }

  async getProperty(id: string) {
    const property = await this.prisma.property.findFirst({
      where: { id, deletedAt: null },
      include: {
        county: true,
        listings: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true, listingType: true, saleType: true, status: true, saleDate: true, saleTime: true, saleTz: true,
            nodRecordedDate: true, sourceStatusRaw: true, openingBid: true, listPrice: true, finalSalePrice: true,
            published: true, createdAt: true, source: { select: { name: true } },
          },
        },
        photos: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], select: { id: true, caption: true } },
      },
    });
    if (!property) throw new NotFoundException('Property not found');
    return {
      property: this.toProperty(property),
      photos: property.photos,
      // Spec 9.3 timeline: oldest first, e.g. notice of default -> trustee sale -> REO listing.
      listings: property.listings.map((l) => ({
        id: l.id,
        listingType: l.listingType,
        saleType: l.saleType,
        status: l.status,
        sourceStatusRaw: l.sourceStatusRaw,
        saleDate: fromDbDate(l.saleDate),
        saleTime: fromDbTime(l.saleTime),
        saleTz: l.saleTz,
        nodRecordedDate: fromDbDate(l.nodRecordedDate),
        openingBid: num(l.openingBid),
        listPrice: num(l.listPrice),
        finalSalePrice: num(l.finalSalePrice),
        published: l.published,
        createdAt: l.createdAt,
        source: l.source.name,
      })),
    };
  }

  /** Section 8 de-duplication: exact parcel + county, exact normalized address + county, then trigram > 0.6. */
  async matchProperties(params: { countyId?: number; parcel?: string; address?: string; excludePropertyId?: string }) {
    const parcel = params.parcel?.trim();
    const normalized = normalizeAddress(params.address);
    const found = new Map<string, { reason: 'parcel' | 'address' | 'similar'; similarity?: number }>();
    const notExcluded = params.excludePropertyId ? { not: params.excludePropertyId } : undefined;

    if (parcel && params.countyId) {
      const rows = await this.prisma.property.findMany({
        where: { countyId: params.countyId, parcelNumber: { equals: parcel, mode: 'insensitive' }, deletedAt: null, id: notExcluded },
        select: { id: true },
      });
      rows.forEach((r) => found.set(r.id, { reason: 'parcel' }));
    }
    if (normalized && params.countyId) {
      const rows = await this.prisma.property.findMany({
        where: { countyId: params.countyId, normalizedAddress: normalized, deletedAt: null, id: notExcluded },
        select: { id: true },
      });
      rows.forEach((r) => !found.has(r.id) && found.set(r.id, { reason: 'address' }));
    }
    if (normalized.length >= 4) {
      const rows = await this.prisma.$queryRaw<{ id: string; sim: number }[]>`
        SELECT id::text AS id, similarity(normalized_address, ${normalized}) AS sim
        FROM properties
        WHERE deleted_at IS NULL AND similarity(normalized_address, ${normalized}) > 0.6
        ORDER BY sim DESC LIMIT 5`;
      rows
        .filter((r) => r.id !== params.excludePropertyId)
        .forEach((r) => !found.has(r.id) && found.set(r.id, { reason: 'similar', similarity: Number(r.sim) }));
    }
    if (!found.size) return { matches: [] };

    const properties = await this.prisma.property.findMany({
      where: { id: { in: [...found.keys()] } },
      include: {
        county: true,
        listings: { where: { deletedAt: null }, select: { id: true, listingType: true, saleType: true, status: true, saleDate: true } },
      },
    });
    const order = { parcel: 0, address: 1, similar: 2 };
    return {
      matches: properties
        .map((p) => ({
          ...found.get(p.id)!,
          property: this.toProperty(p),
          listings: p.listings.map((l) => ({ ...l, saleDate: fromDbDate(l.saleDate) })),
        }))
        .sort((a, b) => order[a.reason] - order[b.reason] || (b.similarity ?? 0) - (a.similarity ?? 0)),
    };
  }

  // ---------- checklist preview ----------

  async checklist(draft: ChecklistDraft & { listingId?: string; propertyId?: string }) {
    const [documentCount, photoCount] = await Promise.all([
      isUuid(draft.listingId) ? this.prisma.document.count({ where: { listingId: draft.listingId } }) : 0,
      isUuid(draft.propertyId) ? this.prisma.photo.count({ where: { propertyId: draft.propertyId } }) : 0,
    ]);
    return publishChecklist({ ...draft, documentCount, photoCount });
  }

  // ---------- create / update ----------

  async create(dto: SaveListingDto, user: RequestUser) {
    this.validate(dto);
    await this.assertLookups(dto);

    let attachTo: string | null = null;
    if (dto.propertyId) {
      const existing = await this.prisma.property.findFirst({ where: { id: dto.propertyId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Property to attach to was not found');
      attachTo = existing.id;
    } else {
      const { matches } = await this.matchProperties({
        countyId: dto.property.countyId,
        parcel: dto.property.parcelNumber ?? undefined,
        address: dto.property.addressStreet ?? undefined,
      });
      const parcelMatch = matches.find((m) => m.reason === 'parcel');
      if (parcelMatch) {
        throw new ConflictException({
          code: 'duplicate_parcel',
          message: 'A property with this parcel number already exists in this county. Add the listing to it instead.',
          matches,
        });
      }
      if (matches.length && !dto.confirmDifferentProperty) {
        throw new ConflictException({
          code: 'possible_duplicate',
          message: 'This looks like a property that already exists. Add the listing to it, or tick "This is a different property".',
          matches,
        });
      }
    }

    const id = await this.run(async (tx) => {
      const propertyData = this.propertyData(dto);
      let propertyId: string;
      if (attachTo) {
        const before = await tx.property.findUniqueOrThrow({ where: { id: attachTo } });
        await tx.property.update({ where: { id: attachTo }, data: propertyData });
        await this.audit(tx, user, 'update', 'property', attachTo, diff(before, propertyData));
        propertyId = attachTo;
      } else {
        const created = await tx.property.create({ data: propertyData });
        await this.audit(tx, user, 'create', 'property', created.id, propertyData);
        propertyId = created.id;
      }

      const listingData = this.listingData(dto);
      const listing = await tx.listing.create({
        data: {
          ...listingData,
          propertyId,
          capturedById: user.id,
          parties: { create: dto.parties.map(partyData) },
        },
      });
      await this.audit(tx, user, 'create', 'listing', listing.id, { ...listingData, parties: dto.parties });
      return listing.id;
    });
    return this.get(id);
  }

  async update(id: string, dto: SaveListingDto, user: RequestUser) {
    this.validate(dto);
    await this.assertLookups(dto);
    const before = await this.prisma.listing.findFirst({ where: { id, deletedAt: null }, include: { property: true, parties: true } });
    if (!before) throw new NotFoundException('Listing not found');

    await this.run(async (tx) => {
      const propertyData = this.propertyData(dto);
      if (propertyData.parcelNumber || propertyData.normalizedAddress) {
        // Editing the address or parcel shouldn't silently turn this into another property's twin.
        const { matches } = await this.matchProperties({
          countyId: propertyData.countyId,
          parcel: propertyData.parcelNumber ?? undefined,
          excludePropertyId: before.propertyId,
        });
        if (matches.some((m) => m.reason === 'parcel')) {
          throw new ConflictException({ code: 'duplicate_parcel', message: 'Another property in this county already has this parcel number.', matches });
        }
      }
      await tx.property.update({ where: { id: before.propertyId }, data: propertyData });
      const propertyDiff = diff(before.property, propertyData);
      if (Object.keys(propertyDiff).length) await this.audit(tx, user, 'update', 'property', before.propertyId, propertyDiff);

      const listingData = this.listingData(dto);
      await tx.listing.update({ where: { id }, data: listingData });
      await tx.party.deleteMany({ where: { listingId: id } });
      if (dto.parties.length) await tx.party.createMany({ data: dto.parties.map((p) => ({ ...partyData(p), listingId: id })) });

      await this.writeEvents(tx, user, id, before, listingData);
      const listingDiff = diff(before, listingData);
      const partiesBefore = before.parties.map((p) => ({ role: p.role, name: p.name, isPublic: p.isPublic }));
      const partiesAfter = dto.parties.map(partyData);
      if (JSON.stringify(partiesBefore) !== JSON.stringify(partiesAfter)) listingDiff.parties = [partiesBefore, partiesAfter];
      if (Object.keys(listingDiff).length) await this.audit(tx, user, 'update', 'listing', id, listingDiff);
    });
    return this.get(id);
  }

  async markVerified(id: string, user: RequestUser) {
    await this.findOrThrow(id);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({ where: { id }, data: { lastVerifiedAt: now } });
      await this.audit(tx, user, 'update', 'listing', id, { lastVerifiedAt: [null, now.toISOString()], note: 'Marked verified' });
    });
    return { lastVerifiedAt: now };
  }

  async setStatus(id: string, status: string, note: string | null | undefined, user: RequestUser) {
    const before = await this.findOrThrow(id);
    if (before.status === status) return this.get(id);
    await this.run(async (tx) => {
      await tx.listing.update({ where: { id }, data: { status: status as never } });
      await tx.listingEvent.create({
        data: { listingId: id, field: 'status', oldValue: before.status, newValue: status, note: note ?? null, changedById: user.id },
      });
      await this.audit(tx, user, 'update', 'listing', id, { status: [before.status, status] });
    });
    return this.get(id);
  }

  // ---------- publish ----------

  async publish(id: string, user: RequestUser, opts: { allowWithoutNotice?: boolean } = {}) {
    this.assertCanPublish(user);
    const listing = await this.prisma.listing.findFirst({ where: { id, deletedAt: null }, include: fullInclude });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.published) return this.toDetail(listing);

    // Spec Q6: a reviewer can't publish a listing they created (PUBLISH_OWN_LISTINGS=true turns this off).
    // The admin is exempt: they own the panel and are the override when no other reviewer is available.
    const allowOwn = this.config.get<string>('PUBLISH_OWN_LISTINGS') === 'true' || user.staffRole === 'admin';
    if (!allowOwn && listing.capturedById === user.id) {
      throw new ForbiddenException('You can’t publish a listing you created. Ask another reviewer or the admin.');
    }

    const check = publishChecklist(this.draftOf(listing));
    // Only the notice document can be waived, and only by the admin: some sources (Pioneer) don't put their notices online.
    const missingKeys = check.items.filter((i) => i.level === 'required' && !i.ok).map((i) => i.key);
    const onlyNoticeMissing = missingKeys.length === 1 && missingKeys[0] === 'documents';
    const waived = !check.canPublish && onlyNoticeMissing && user.staffRole === 'admin' && opts.allowWithoutNotice === true;
    if (!check.canPublish && !waived) {
      throw new UnprocessableEntityException({
        code: 'incomplete',
        message: `Missing: ${check.missing.join(', ')}`,
        missing: check.missing,
        overridable: onlyNoticeMissing && user.staffRole === 'admin',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({ where: { id }, data: { published: true, publishedAt: new Date(), publishedById: user.id } });
      await this.audit(tx, user, 'publish', 'listing', id, waived ? { override: 'Published by the admin without the notice document (not available online from the source).' } : null);
    });
    return this.get(id);
  }

  async unpublish(id: string, user: RequestUser) {
    this.assertCanPublish(user);
    const listing = await this.findOrThrow(id);
    if (!listing.published) return this.get(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({ where: { id }, data: { published: false, publishedAt: null, publishedById: null } });
      await this.audit(tx, user, 'unpublish', 'listing', id, null);
    });
    return this.get(id);
  }

  /** Soft delete (spec section 8 "Audit"): hidden everywhere, kept in the database. */
  async remove(id: string, user: RequestUser) {
    this.assertCanPublish(user, 'Only reviewers and the admin can delete listings.');
    await this.findOrThrow(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({ where: { id }, data: { deletedAt: new Date(), published: false } });
      await this.audit(tx, user, 'delete', 'listing', id, null);
    });
    return { deleted: true };
  }

  // ---------- sources (spec 9.4) ----------

  async sources() {
    const [sources, counts, drafts] = await Promise.all([
      this.prisma.source.findMany({ orderBy: [{ role: 'asc' }, { name: 'asc' }] }),
      this.prisma.listing.groupBy({ by: ['sourceId'], where: { deletedAt: null }, _count: true }),
      this.prisma.listing.groupBy({ by: ['sourceId'], where: { deletedAt: null, published: false }, _count: true }),
    ]);
    const bySource = new Map(counts.map((c) => [c.sourceId, c._count]));
    const draftsBySource = new Map(drafts.map((c) => [c.sourceId, c._count]));
    return { sources: sources.map((s) => ({ ...s, listingCount: bySource.get(s.id) ?? 0, draftCount: draftsBySource.get(s.id) ?? 0 })) };
  }

  async saveSource(id: string | null, data: Prisma.SourceCreateInput, user: RequestUser) {
    try {
      const saved = await this.prisma.$transaction(async (tx) => {
        const before = id ? await tx.source.findUnique({ where: { id } }) : null;
        if (id && !before) throw new NotFoundException('Source not found');
        const s = id ? await tx.source.update({ where: { id }, data }) : await tx.source.create({ data });
        await this.audit(tx, user, id ? 'update' : 'create', 'source', s.id, before ? diff(before, data as Record<string, unknown>) : data);
        return s;
      });
      return { source: saved };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('A source with this name already exists');
      }
      throw err;
    }
  }

  // ---------- helpers ----------

  private assertCanPublish(user: RequestUser, message = 'Only reviewers and the admin can publish or unpublish listings.') {
    if (user.staffRole !== 'reviewer' && user.staffRole !== 'admin') {
      throw new ForbiddenException(message);
    }
  }

  private async findOrThrow(id: string) {
    const listing = await this.prisma.listing.findFirst({ where: { id, deletedAt: null } });
    if (!listing) throw new NotFoundException('Listing not found');
    return listing;
  }

  /** Cross-field rules the DTO can't express (spec section 6, field-level rules). */
  private validate(dto: SaveListingDto) {
    const errors: string[] = [];
    const { property: p, listing: l } = dto;
    if (l.saleTime && !l.saleTz) errors.push('Choose a time zone for the sale time');
    if (l.amountOwing != null && !l.amountOwingAsOf) errors.push('Amount owing needs an "as of" date');
    if (p.baths != null && Math.round(p.baths * 2) !== p.baths * 2) errors.push('Baths must be in steps of 0.5');
    if (p.yearBuilt != null && p.yearBuilt > new Date().getFullYear()) errors.push('Year built can’t be in the future');
    if (errors.length) throw new BadRequestException(errors);
  }

  private async assertLookups(dto: SaveListingDto) {
    const [county, source] = await Promise.all([
      this.prisma.county.findUnique({ where: { id: dto.property.countyId } }),
      this.prisma.source.findUnique({ where: { id: dto.listing.sourceId } }),
    ]);
    if (!county) throw new BadRequestException(['Choose a county']);
    if (!source) throw new BadRequestException(['Choose a source']);
  }

  /** Runs a write transaction, turning the spec's unique rules into readable 409s. */
  private async run<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(fn);
    } catch (err) {
      // Prisma reports the partial unique indexes by their columns, not their names.
      const target = err instanceof Prisma.PrismaClientKnownRequestError ? JSON.stringify(err.meta?.target ?? '') : '';
      const text = `${err instanceof Error ? err.message : ''} ${target}`;
      if (text.includes('one_open_auction_per_property') || (target.includes('property_id') && !target.includes('parcel'))) {
        throw new ConflictException({
          code: 'open_auction_exists',
          message: 'This property already has an active or on-hold auction listing. Update that one, or change its status first.',
        });
      }
      if (text.includes('properties_parcel_uq') || target.includes('parcel_number')) {
        throw new ConflictException({ code: 'duplicate_parcel', message: 'Another property in this county already has this parcel number.' });
      }
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('This would create a duplicate.');
      }
      throw err;
    }
  }

  private propertyData(dto: SaveListingDto) {
    const p = dto.property;
    return {
      addressStreet: p.addressStreet ?? null,
      city: p.city ?? null,
      zip: p.zip ?? null,
      countyId: p.countyId,
      parcelNumber: p.parcelNumber ?? null,
      legalDescription: p.legalDescription ?? null,
      latitude: p.latitude ?? null,
      longitude: p.longitude ?? null,
      normalizedAddress: normalizeAddress(p.addressStreet),
      propertyType: (p.propertyType ?? null) as Prisma.PropertyCreateInput['propertyType'],
      beds: p.beds ?? null,
      baths: p.baths ?? null,
      sqft: p.sqft ?? null,
      lotAcres: p.lotAcres ?? null,
      yearBuilt: p.yearBuilt ?? null,
      assessedValue: p.assessedValue ?? null,
      assessedYear: p.assessedYear ?? null,
      ownerOfRecord: p.ownerOfRecord ?? null,
      occupancy: (p.occupancy ?? 'unknown') as Prisma.PropertyCreateInput['occupancy'],
      description: p.description ?? null,
    };
  }

  private listingData(dto: SaveListingDto) {
    const l = dto.listing;
    return {
      listingType: l.listingType as Prisma.ListingCreateInput['listingType'],
      saleType: l.saleType as Prisma.ListingCreateInput['saleType'],
      status: (l.status ?? 'active') as Prisma.ListingCreateInput['status'],
      sourceStatusRaw: l.sourceStatusRaw ?? null,
      saleDate: toDbDate(l.saleDate),
      saleTime: toDbTime(l.saleTime),
      saleTz: l.saleTz ?? null,
      saleLocation: l.saleLocation ?? null,
      auctionFormat: (l.auctionFormat ?? 'not_applicable') as Prisma.ListingCreateInput['auctionFormat'],
      openingBid: l.openingBid ?? null,
      openingBidNote: l.openingBidNote ?? null,
      listPrice: l.listPrice ?? null,
      reservePrice: l.reservePrice ?? null,
      buyerPremium: l.buyerPremium ?? null,
      paymentTerms: l.paymentTerms ?? null,
      financingAvailable: l.financingAvailable ?? null,
      redemptionPeriod: l.redemptionPeriod ?? null,
      finalSalePrice: l.finalSalePrice ?? null,
      fileNumber: l.fileNumber ?? null,
      caseNumber: l.caseNumber ?? null,
      sheriffCaseNumber: l.sheriffCaseNumber ?? null,
      court: l.court ?? null,
      deedOfTrustDate: toDbDate(l.deedOfTrustDate),
      deedOfTrustInstrument: l.deedOfTrustInstrument ?? null,
      nodRecordedDate: toDbDate(l.nodRecordedDate),
      nodInstrument: l.nodInstrument ?? null,
      amountOwing: l.amountOwing ?? null,
      amountOwingAsOf: toDbDate(l.amountOwingAsOf),
      judgmentAmount: l.judgmentAmount ?? null,
      defaultReason: l.defaultReason ?? null,
      loanType: l.loanType ?? null,
      contactName: l.contactName ?? null,
      contactPhone: l.contactPhone ?? null,
      contactEmail: l.contactEmail ?? null,
      sourceId: l.sourceId,
      sourceUrl: l.sourceUrl,
      sourceRef: l.sourceRef ?? null,
      internalNotes: l.internalNotes ?? null,
    };
  }

  private async writeEvents(tx: Tx, user: RequestUser, listingId: string, before: Record<string, unknown>, after: Record<string, unknown>) {
    for (const field of TRACKED_FIELDS) {
      const oldValue = display(field, before[field]);
      const newValue = display(field, after[field]);
      if (oldValue !== newValue) {
        await tx.listingEvent.create({
          data: { listingId, field: snake(field), oldValue, newValue, changedById: user.id },
        });
      }
    }
  }

  private audit(tx: Tx, user: RequestUser, action: string, entity: string, entityId: string, data: unknown) {
    return tx.auditLog.create({
      data: { userId: user.id, action, entity, entityId, diff: data === null ? Prisma.DbNull : (jsonSafe(data) as Prisma.InputJsonValue) },
    });
  }

  private draftOf(l: FullListing): ChecklistDraft {
    const detail = this.toDetail(l);
    return {
      property: detail.property as unknown as Record<string, unknown>,
      listing: detail.listing as unknown as Record<string, unknown>,
      parties: detail.parties,
      documentCount: l._count.documents,
      photoCount: l.property._count.photos,
    };
  }

  private toProperty(p: PropertyRow) {
    return {
      id: p.id,
      addressStreet: p.addressStreet,
      city: p.city,
      state: p.state,
      zip: p.zip,
      countyId: p.countyId,
      county: { id: p.county.id, name: p.county.name, defaultTz: p.county.defaultTz },
      parcelNumber: p.parcelNumber,
      legalDescription: p.legalDescription,
      latitude: num(p.latitude),
      longitude: num(p.longitude),
      propertyType: p.propertyType,
      beds: num(p.beds),
      baths: num(p.baths),
      sqft: p.sqft,
      lotAcres: num(p.lotAcres),
      yearBuilt: p.yearBuilt,
      assessedValue: num(p.assessedValue),
      assessedYear: p.assessedYear,
      ownerOfRecord: p.ownerOfRecord,
      occupancy: p.occupancy,
      description: p.description,
    };
  }

  private toDetail(l: FullListing) {
    const saleDate = fromDbDate(l.saleDate);
    const listing = {
      id: l.id,
      propertyId: l.propertyId,
      listingType: l.listingType,
      saleType: l.saleType,
      status: l.status,
      sourceStatusRaw: l.sourceStatusRaw,
      saleDate,
      saleTime: fromDbTime(l.saleTime),
      saleTz: l.saleTz,
      saleLocation: l.saleLocation,
      auctionFormat: l.auctionFormat,
      openingBid: num(l.openingBid),
      openingBidNote: l.openingBidNote,
      listPrice: num(l.listPrice),
      reservePrice: num(l.reservePrice),
      buyerPremium: l.buyerPremium,
      paymentTerms: l.paymentTerms,
      financingAvailable: l.financingAvailable,
      redemptionPeriod: l.redemptionPeriod,
      finalSalePrice: num(l.finalSalePrice),
      fileNumber: l.fileNumber,
      caseNumber: l.caseNumber,
      sheriffCaseNumber: l.sheriffCaseNumber,
      court: l.court,
      deedOfTrustDate: fromDbDate(l.deedOfTrustDate),
      deedOfTrustInstrument: l.deedOfTrustInstrument,
      nodRecordedDate: fromDbDate(l.nodRecordedDate),
      nodInstrument: l.nodInstrument,
      amountOwing: num(l.amountOwing),
      amountOwingAsOf: fromDbDate(l.amountOwingAsOf),
      judgmentAmount: num(l.judgmentAmount),
      defaultReason: l.defaultReason,
      loanType: l.loanType,
      contactName: l.contactName,
      contactPhone: l.contactPhone,
      contactEmail: l.contactEmail,
      sourceId: l.sourceId,
      sourceUrl: l.sourceUrl,
      sourceRef: l.sourceRef,
      internalNotes: l.internalNotes,
      published: l.published,
      publishedAt: l.publishedAt,
      capturedAt: l.capturedAt,
      lastVerifiedAt: l.lastVerifiedAt,
      updatedAt: l.updatedAt,
    };
    const parties = l.parties.map((p) => ({ id: p.id, role: p.role, name: p.name, isPublic: p.isPublic }));
    const property = this.toProperty(l.property);
    const counts = { documents: l._count.documents, photos: l.property._count.photos };
    return {
      listing,
      property,
      parties,
      source: l.source,
      capturedBy: l.capturedBy,
      publishedBy: l.publishedBy,
      badges: listingBadges({ status: l.status, listingType: l.listingType, lastVerifiedAt: l.lastVerifiedAt, saleDate }),
      counts,
      checklist: publishChecklist({
        property: property as unknown as Record<string, unknown>,
        listing: listing as unknown as Record<string, unknown>,
        parties,
        documentCount: counts.documents,
        photoCount: counts.photos,
      }),
      events: l.events.map((e) => ({
        id: e.id.toString(),
        field: e.field,
        oldValue: e.oldValue,
        newValue: e.newValue,
        note: e.note,
        changedBy: e.changedBy?.name ?? null,
        changedAt: e.changedAt,
      })),
    };
  }
}

function partyData(p: { role: string; name: string; isPublic?: boolean }) {
  // Spec Q3: borrower and defendant names stay admin-only unless explicitly marked public.
  const defaultPublic = p.role !== 'borrower' && p.role !== 'defendant';
  return { role: p.role as Prisma.PartyCreateInput['role'], name: p.name, isPublic: p.isPublic ?? defaultPublic };
}

/** Stable string form used for listing_events and diffs. */
function display(field: string, v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return field === 'saleTime' ? fromDbTime(v) : field === 'saleDate' ? fromDbDate(v) : v.toISOString();
  if (v instanceof Prisma.Decimal) return v.toFixed(2);
  if (typeof v === 'number') return field === 'openingBid' || field === 'listPrice' ? v.toFixed(2) : String(v);
  return String(v);
}

/** Fields in `after` whose value differs from `before`, as { field: [old, new] }. */
function diff(before: Record<string, unknown>, after: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(after)) {
    const a = normalizeForDiff(key, before[key]);
    const b = normalizeForDiff(key, value);
    if (a !== b) out[key] = [a, b];
  }
  return out;
}

function normalizeForDiff(key: string, v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return key === 'saleTime' ? fromDbTime(v) : /Date$|AsOf$/.test(key) ? fromDbDate(v) : v.toISOString();
  if (v instanceof Prisma.Decimal) return v.toString();
  if (typeof v === 'number') return String(v);
  return String(v);
}

function jsonSafe(v: unknown): unknown {
  return JSON.parse(JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? x.toString() : x)));
}

const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const isUuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
