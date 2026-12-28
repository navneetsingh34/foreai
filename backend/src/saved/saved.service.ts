import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { cardInclude, toCard, viewableListing, visibleListing } from '../public/public.service';

export const DEFAULT_COLLECTION = 'Saved listings';
const MAX_COLLECTIONS = 50;

/**
 * A customer's saved listings. Every query is scoped to the signed-in user, and only listings the
 * public site would show are returned (a hidden one stays saved and reappears if it's published again).
 */
@Injectable()
export class SavedService {
  constructor(private readonly prisma: PrismaService) {}

  /** All collections (default first) plus which listings are saved where. */
  async overview(userId: string) {
    await this.ensureDefault(userId);
    const rows = await this.prisma.collection.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      include: {
        items: {
          where: { listing: viewableListing },
          orderBy: { createdAt: 'desc' },
          select: {
            listingId: true,
            listing: {
              select: {
                property: {
                  select: { photos: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], take: 1, select: { id: true } } },
                },
              },
            },
          },
        },
      },
    });
    return {
      collections: rows.map((c) => ({
        id: c.id,
        name: c.name,
        isDefault: c.isDefault,
        listingIds: c.items.map((i) => i.listingId),
        // Up to three photos for the folder preview.
        coverPhotoIds: c.items.flatMap((i) => i.listing.property.photos.map((p) => p.id)).slice(0, 3),
      })),
    };
  }

  /** The listings in one collection, most recently saved first. */
  async items(userId: string, collectionId: string) {
    const collection = await this.owned(userId, collectionId);
    const [rows, total] = await Promise.all([
      this.prisma.savedListing.findMany({
        where: { collectionId, listing: viewableListing },
        orderBy: { createdAt: 'desc' },
        include: { listing: { include: cardInclude } },
      }),
      this.prisma.savedListing.count({ where: { collectionId } }),
    ]);
    return {
      collection: { id: collection.id, name: collection.name, isDefault: collection.isDefault },
      items: rows.map((r) => toCard(r.listing)),
      unavailable: total - rows.length,
    };
  }

  async create(userId: string, name: string) {
    await this.ensureDefault(userId);
    if ((await this.prisma.collection.count({ where: { userId } })) >= MAX_COLLECTIONS) {
      throw new BadRequestException(`You can have up to ${MAX_COLLECTIONS} collections.`);
    }
    await this.assertNameFree(userId, name);
    const c = await this.prisma.collection.create({ data: { userId, name } });
    return { id: c.id, name: c.name, isDefault: c.isDefault };
  }

  async rename(userId: string, id: string, name: string) {
    const collection = await this.owned(userId, id);
    if (collection.isDefault) throw new BadRequestException('The default collection can’t be renamed.');
    await this.assertNameFree(userId, name, id);
    await this.prisma.collection.update({ where: { id }, data: { name } });
  }

  async remove(userId: string, id: string) {
    const collection = await this.owned(userId, id);
    if (collection.isDefault) throw new BadRequestException('The default collection can’t be deleted.');
    await this.prisma.collection.delete({ where: { id } });
  }

  /** Makes the listing belong to exactly these collections; an empty list unsaves it everywhere. */
  async setListing(userId: string, listingId: string, collectionIds: string[]) {
    const wanted = [...new Set(collectionIds)];
    if (wanted.length) {
      const owned = await this.prisma.collection.count({ where: { userId, id: { in: wanted } } });
      if (owned !== wanted.length) throw new NotFoundException('Collection not found');
      const listing = await this.prisma.listing.findFirst({ where: { id: listingId, ...visibleListing }, select: { id: true } });
      if (!listing) throw new NotFoundException('This listing is no longer available.');
    }
    await this.prisma.$transaction([
      this.prisma.savedListing.deleteMany({ where: { listingId, collection: { userId }, collectionId: { notIn: wanted } } }),
      this.prisma.savedListing.createMany({ data: wanted.map((collectionId) => ({ collectionId, listingId })), skipDuplicates: true }),
    ]);
    return this.overview(userId);
  }

  async removeFrom(userId: string, collectionId: string, listingId: string) {
    await this.owned(userId, collectionId);
    await this.prisma.savedListing.deleteMany({ where: { collectionId, listingId } });
  }

  /** The customer's own display name, edited on the profile page. */
  async updateName(userId: string, name: string) {
    await this.prisma.user.update({ where: { id: userId }, data: { name } });
  }

  /** Turns the "saved property sold" emails on or off. */
  async updateAlerts(userId: string, enabled: boolean) {
    await this.prisma.user.update({ where: { id: userId }, data: { emailAlerts: enabled } });
  }

  /** Unsaves everything in one collection; the collection itself stays. */
  async clear(userId: string, collectionId: string) {
    await this.owned(userId, collectionId);
    await this.prisma.savedListing.deleteMany({ where: { collectionId } });
  }

  /** Deletes all the customer's own collections and unsaves everything. The default collection stays, empty. */
  async removeAll(userId: string) {
    await this.prisma.$transaction([
      this.prisma.savedListing.deleteMany({ where: { collection: { userId } } }),
      this.prisma.collection.deleteMany({ where: { userId, isDefault: false } }),
    ]);
  }

  private async ensureDefault(userId: string) {
    await this.prisma.collection.createMany({
      data: [{ userId, name: DEFAULT_COLLECTION, isDefault: true }],
      skipDuplicates: true, // already there, or created by a parallel request
    });
  }

  private async owned(userId: string, id: string) {
    const c = await this.prisma.collection.findFirst({ where: { id, userId } });
    if (!c) throw new NotFoundException('Collection not found');
    return c;
  }

  private async assertNameFree(userId: string, name: string, except?: string) {
    const clash = await this.prisma.collection.findFirst({
      where: { userId, name: { equals: name, mode: 'insensitive' }, id: except ? { not: except } : undefined },
    });
    if (clash) throw new ConflictException('You already have a collection with that name.');
  }
}
