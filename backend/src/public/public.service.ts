import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../media/storage.service';
import { fromDbDate, fromDbTime, num } from '../listings/values';

/**
 * Spec section 7 "Public visibility": published, not deleted, and Active / On Hold / Under Offer.
 * Everything the public site sees goes through this filter.
 */
export const visibleListing = {
  published: true,
  deletedAt: null,
  status: { in: ['active', 'on_hold', 'under_offer'] },
  property: { deletedAt: null },
} satisfies Prisma.ListingWhereInput;

/**
 * What can still be opened by its link: everything above plus Sold. A sold listing is not offered in search
 * results, but the page stays up (marked Sold) so people who saved or bookmarked it see what happened.
 */
export const viewableListing = {
  ...visibleListing,
  status: { in: ['active', 'on_hold', 'under_offer', 'sold'] },
} satisfies Prisma.ListingWhereInput;

export interface PublicQuery {
  listingType?: string;
  saleType?: string;
  countyId?: number;
  q?: string;
  minBeds?: number;
  maxBeds?: number;
  maxPrice?: number;
  minPrice?: number;
  minBaths?: number;
  maxBaths?: number;
  minSqft?: number;
  minLotAcres?: number;
  propertyType?: string;
  /** Sale date range, YYYY-MM-DD. */
  saleFrom?: string;
  saleTo?: string;
  /** Any of these cities, counties or ZIP codes. */
  places?: string[];
  sort?: 'sale_date' | 'newest' | 'price_asc' | 'price_desc';
  page: number;
  pageSize: number;
}

export const cardInclude = {
  property: {
    include: {
      county: { select: { name: true } },
      photos: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], take: 1, select: { id: true } },
      _count: { select: { photos: true } },
    },
  },
} satisfies Prisma.ListingInclude;

type CardRow = Prisma.ListingGetPayload<{ include: typeof cardInclude }>;

@Injectable()
export class PublicService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async list(q: PublicQuery) {
    const and: Prisma.ListingWhereInput[] = [visibleListing];
    if (q.listingType) and.push({ listingType: q.listingType as never });
    if (q.saleType) and.push({ saleType: q.saleType as never });
    if (q.countyId) and.push({ property: { countyId: q.countyId } });
    if (q.minBeds) and.push({ property: { beds: { gte: q.minBeds } } });
    if (q.maxBeds) and.push({ property: { beds: { lte: q.maxBeds } } });
    if (q.maxPrice) {
      // Auctions compare the opening bid, other listings the list price.
      and.push({ OR: [{ listPrice: { lte: q.maxPrice } }, { listPrice: null, openingBid: { lte: q.maxPrice } }] });
    }
    if (q.minPrice) {
      and.push({ OR: [{ listPrice: { gte: q.minPrice } }, { listPrice: null, openingBid: { gte: q.minPrice } }] });
    }
    if (q.minBaths) and.push({ property: { baths: { gte: q.minBaths } } });
    if (q.maxBaths) and.push({ property: { baths: { lte: q.maxBaths } } });
    if (q.minSqft) and.push({ property: { sqft: { gte: q.minSqft } } });
    if (q.minLotAcres) and.push({ property: { lotAcres: { gte: q.minLotAcres } } });
    if (q.propertyType) and.push({ property: { propertyType: q.propertyType as never } });
    if (q.saleFrom || q.saleTo) {
      and.push({ saleDate: { gte: q.saleFrom ? new Date(q.saleFrom) : undefined, lte: q.saleTo ? new Date(q.saleTo) : undefined } });
    }
    const text = q.q?.trim();
    if (text) and.push(matchesPlace(text));
    if (q.places?.length) and.push({ OR: q.places.map(matchesPlace) });

    const orderBy: Prisma.ListingOrderByWithRelationInput[] =
      q.sort === 'newest'
        ? [{ publishedAt: 'desc' }]
        : q.sort === 'price_asc'
          ? [{ listPrice: { sort: 'asc', nulls: 'last' } }, { openingBid: { sort: 'asc', nulls: 'last' } }]
          : q.sort === 'price_desc'
            ? [{ listPrice: { sort: 'desc', nulls: 'last' } }, { openingBid: { sort: 'desc', nulls: 'last' } }]
            : [{ saleDate: { sort: 'asc', nulls: 'last' } }, { publishedAt: 'desc' }];

    const where = { AND: and };
    const [total, rows] = await Promise.all([
      this.prisma.listing.count({ where }),
      this.prisma.listing.findMany({
        where,
        orderBy,
        include: cardInclude,
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
    ]);
    return { total, page: q.page, pageSize: q.pageSize, items: rows.map(toCard) };
  }

  /** Plans the admin has set live, in display order. Draft and archived plans never leave the server. */
  async plans() {
    const plans = await this.prisma.plan.findMany({
      where: { status: 'active' },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        name: true,
        slug: true,
        tagline: true,
        priceAmount: true,
        currency: true,
        interval: true,
        trialDays: true,
        aiMessagesPerMonth: true,
        aiTokensPerMonth: true,
        features: true,
        badge: true,
        ctaLabel: true,
      },
    });
    return { plans: plans.map((p) => ({ ...p, features: Array.isArray(p.features) ? (p.features as string[]) : [] })) };
  }

  /** Headline numbers for the site masthead. */
  async stats() {
    const [byType, counties] = await Promise.all([
      this.prisma.listing.groupBy({ by: ['listingType'], where: visibleListing, _count: true }),
      this.prisma.property.findMany({
        where: { deletedAt: null, listings: { some: visibleListing } },
        distinct: ['countyId'],
        select: { countyId: true },
      }),
    ]);
    const count = (t: string) => byType.find((b) => b.listingType === t)?._count ?? 0;
    return {
      total: byType.reduce((n, b) => n + b._count, 0),
      auctions: count('defaulted_auction'),
      bankOwned: count('foreclosure'),
      openForSale: count('open_for_sale'),
      counties: counties.length,
    };
  }

  async get(id: string) {
    const l = await this.prisma.listing.findFirst({
      where: { id, ...viewableListing },
      include: {
        property: {
          include: {
            county: { select: { name: true } },
            photos: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], select: { id: true, caption: true } },
          },
        },
        source: { select: { name: true } },
        // Spec section 8 "Privacy": never parties with is_public = false.
        parties: { where: { isPublic: true }, select: { role: true, name: true } },
        documents: {
          where: { isPublic: true },
          orderBy: { createdAt: 'asc' },
          select: { id: true, type: true, filename: true, mime: true, sizeBytes: true, recordedDate: true },
        },
      },
    });
    if (!l) throw new NotFoundException('Listing not found');
    const p = l.property;

    // Explicit allow-list: owner_of_record, internal_notes, source_status_raw and staff fields are never copied.
    return {
      ...toCard({ ...l, property: { ...p, photos: p.photos.slice(0, 1), _count: { photos: p.photos.length } } }),
      property: {
        addressStreet: p.addressStreet,
        city: p.city,
        state: p.state,
        zip: p.zip,
        county: p.county.name,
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
        occupancy: p.occupancy,
        description: p.description,
      },
      sale: {
        saleLocation: l.saleLocation,
        auctionFormat: l.auctionFormat,
        reservePrice: num(l.reservePrice),
        buyerPremium: l.buyerPremium,
        paymentTerms: l.paymentTerms,
        financingAvailable: l.financingAvailable,
        redemptionPeriod: l.redemptionPeriod,
      },
      legal: {
        fileNumber: l.fileNumber,
        caseNumber: l.caseNumber,
        sheriffCaseNumber: l.sheriffCaseNumber,
        court: l.court,
        deedOfTrustDate: fromDbDate(l.deedOfTrustDate),
        nodRecordedDate: fromDbDate(l.nodRecordedDate),
        amountOwing: num(l.amountOwing),
        amountOwingAsOf: fromDbDate(l.amountOwingAsOf),
        judgmentAmount: num(l.judgmentAmount),
        loanType: l.loanType,
      },
      source: { name: l.source.name, url: l.sourceUrl },
      parties: l.parties,
      photos: p.photos,
      documents: l.documents.map((d) => ({ ...d, recordedDate: fromDbDate(d.recordedDate) })),
      lastVerifiedAt: l.lastVerifiedAt,
    };
  }

  /** A photo is public while its property has at least one visible listing. */
  async photoFile(id: string) {
    const photo = await this.prisma.photo.findFirst({
      where: { id, property: { deletedAt: null, listings: { some: viewableListing } } },
    });
    if (!photo) throw new NotFoundException('Photo not found');
    const ext = photo.storageKey.split('.').pop();
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    return { stream: await this.storage.stream(photo.storageKey), mime };
  }

  async documentFile(id: string) {
    const doc = await this.prisma.document.findFirst({ where: { id, isPublic: true, listing: viewableListing } });
    if (!doc) throw new NotFoundException('Document not found');
    return { stream: await this.storage.stream(doc.storageKey), mime: doc.mime, filename: doc.filename };
  }
}

/** A street, city, county or ZIP code containing the text. */
function matchesPlace(text: string): Prisma.ListingWhereInput {
  const contains = { contains: text, mode: 'insensitive' as const };
  return {
    OR: [
      { property: { addressStreet: contains } },
      { property: { city: contains } },
      { property: { zip: { startsWith: text } } },
      { property: { county: { name: contains } } },
    ],
  };
}

export function toCard(l: CardRow) {
  const p = l.property;
  return {
    id: l.id,
    listingType: l.listingType,
    saleType: l.saleType,
    status: l.status,
    saleDate: fromDbDate(l.saleDate),
    saleTime: fromDbTime(l.saleTime),
    saleTz: l.saleTz,
    auctionFormat: l.auctionFormat,
    openingBid: num(l.openingBid),
    openingBidNote: l.openingBidNote,
    listPrice: num(l.listPrice),
    publishedAt: l.publishedAt,
    address: p.addressStreet,
    city: p.city,
    zip: p.zip,
    county: p.county.name,
    propertyType: p.propertyType,
    beds: num(p.beds),
    baths: num(p.baths),
    sqft: p.sqft,
    summary: p.description ? p.description.slice(0, 240) : null,
    photoId: p.photos[0]?.id ?? null,
    photoCount: p._count.photos,
  };
}
