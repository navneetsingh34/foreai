import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ListingsService } from '../listings/listings.service';
import { STATUS_SUGGESTIONS } from '../listings/listing-rules';
import { MediaService } from '../media/media.service';
import { RequestUser } from '../common/types/request-user.interface';
import { COUNTIES } from '../seed/seed-data';

/** One sale as read from the Pioneer calendar by the standalone `pioneer-sync` service. */
export interface PioneerSale {
  file: string; street: string; city: string; zip: string; county: string;
  nodDate: string; nodInstrument: string | null; nodPdf: string | null; amountOwing: number | null;
  saleDate: string; saleTime: string; timezone: string; location: string;
  openingBid: number | null; openingBidRaw: string | null; result: string; photoUrl: string | null;
}
export interface ImportSource { name: string; website: string; category: string; role: string; [k: string]: unknown }
export interface ImportBody { source: ImportSource; sales: PioneerSale[]; dryRun?: boolean }

const COUNTY_FIXES: Record<string, string> = { Boneville: 'Bonneville' }; // typo on Pioneer's page
const SYSTEM_USER = { id: 'admin', staffRole: 'admin' } as unknown as RequestUser;
const num = (v: unknown) => (v == null ? null : Number(v));
const isoDate = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const hhmm = (d: Date | null) => (d ? d.toISOString().slice(11, 16) : null);

/**
 * Applies a batch of Pioneer sales: new ones become UNPUBLISHED drafts, known ones are updated when the source
 * changed, and sales that vanished are only reported. Goes through ListingsService, so the same rules as the admin panel apply.
 */
@Injectable()
export class ImportService {
  private readonly logger = new Logger('Import');

  constructor(
    private readonly prisma: PrismaService,
    private readonly listings: ListingsService,
    private readonly media: MediaService,
  ) {}

  async applyPioneer(body: ImportBody) {
    const { source: src, sales, dryRun: DRY = false } = body;
    const summary = { dryRun: DRY, created: [] as string[], updated: [] as unknown[], unchanged: 0, gone: [] as string[], failed: [] as { file: string; error: string }[], needsPhoto: [] as { file: string; photoUrl: string }[] };

    let source = await this.prisma.source.findUnique({ where: { name: src.name } });
    if (!source && !DRY) source = (await this.listings.saveSource(null, src as unknown as Prisma.SourceCreateInput, SYSTEM_USER)).source;
    if (!DRY) await this.prisma.county.createMany({ data: COUNTIES, skipDuplicates: true });
    const counties = new Map((await this.prisma.county.findMany()).map((c) => [c.name, c.id]));
    const statusFor = (raw: string) => STATUS_SUGGESTIONS.find((r) => r.match.some((m) => raw.toLowerCase().includes(m)))?.status ?? 'active';

    const existing = source ? await this.prisma.listing.findMany({ where: { sourceId: source.id, deletedAt: null, sourceRef: { not: null } } }) : [];
    const byRef = new Map(existing.map((l) => [l.sourceRef as string, l]));

    for (const s of sales) {
      const status = statusFor(s.result);
      const old = byRef.get(s.file);

      if (!old) {
        const countyId = counties.get(COUNTY_FIXES[s.county] ?? s.county);
        if (!countyId) { summary.failed.push({ file: s.file, error: `unknown county ${s.county}` }); continue; }
        const notes = [
          'Imported automatically from the Pioneer foreclosure calendar. Check the details against the notice before publishing.',
          s.nodPdf ? `Notice of Default PDF: ${s.nodPdf} (it returned 404 when last checked, so no document is attached).` : 'No Notice of Default link on the calendar.',
        ];
        if (s.saleTime >= '18:00') notes.push(`Source gives the sale time as ${s.saleTime}. Probably an AM/PM typo: confirm before publishing.`);
        if (DRY) { summary.created.push(s.file); continue; }
        try {
          await this.listings.create({
            confirmDifferentProperty: true,
            property: { addressStreet: s.street, city: s.city, zip: s.zip, countyId },
            listing: {
              listingType: 'defaulted_auction', saleType: 'trustee_sale', status, sourceStatusRaw: s.result,
              saleDate: s.saleDate, saleTime: s.saleTime, saleTz: s.timezone, saleLocation: s.location, auctionFormat: 'in_person',
              openingBid: s.openingBid, openingBidNote: s.openingBid == null ? s.openingBidRaw : null, redemptionPeriod: 'None',
              fileNumber: s.file, nodRecordedDate: s.nodDate, nodInstrument: s.nodInstrument, amountOwing: s.amountOwing, amountOwingAsOf: s.nodDate,
              sourceId: source!.id, sourceUrl: src.website, sourceRef: s.file, internalNotes: notes.join(' '),
            },
            parties: [{ role: 'trustee', name: src.name, isPublic: true }],
          } as never, SYSTEM_USER);
          summary.created.push(s.file);
        } catch (e) {
          summary.failed.push({ file: s.file, error: (e as { response?: { message?: string } }).response?.message ?? (e as Error).message });
        }
        continue;
      }

      // Already known: record only what changed at the source, and keep the history.
      const changes: { field: string; before: unknown; after: unknown }[] = [];
      const check = (field: string, before: unknown, after: unknown) => { if (String(before ?? '') !== String(after ?? '')) changes.push({ field, before: before ?? null, after: after ?? null }); };
      check('saleDate', isoDate(old.saleDate), s.saleDate);
      check('saleTime', hhmm(old.saleTime), s.saleTime);
      check('openingBid', num(old.openingBid), s.openingBid);
      check('amountOwing', num(old.amountOwing), s.amountOwing);
      const statusChanged = (old.sourceStatusRaw ?? '') !== s.result;
      if (!changes.length && !statusChanged) { summary.unchanged++; continue; }
      summary.updated.push({ file: s.file, changes, status: statusChanged ? [old.sourceStatusRaw, s.result] : null });
      if (DRY) continue;

      try {
        const data: Prisma.ListingUncheckedUpdateInput = {};
        if (changes.some((c) => c.field === 'saleDate')) data.saleDate = new Date(`${s.saleDate}T00:00:00.000Z`);
        if (changes.some((c) => c.field === 'saleTime')) data.saleTime = new Date(`1970-01-01T${s.saleTime}:00.000Z`);
        if (changes.some((c) => c.field === 'openingBid')) data.openingBid = s.openingBid;
        if (changes.some((c) => c.field === 'amountOwing')) data.amountOwing = s.amountOwing;
        if (statusChanged) data.sourceStatusRaw = s.result;
        await this.prisma.listing.update({ where: { id: old.id }, data });
        for (const c of changes) {
          await this.prisma.listingEvent.create({ data: { listingId: old.id, field: c.field, oldValue: c.before == null ? null : String(c.before), newValue: c.after == null ? null : String(c.after), note: 'Pioneer calendar sync', changedById: null } });
        }
        // Platform status follows the source's wording, but only when the source's wording changed.
        if (statusChanged && old.status !== status) await this.listings.setStatus(old.id, status, `Pioneer calendar now says "${s.result}"`, SYSTEM_USER);
      } catch (e) {
        summary.failed.push({ file: s.file, error: (e as Error).message });
      }
    }

    // Listings of this source that have no photo yet but the calendar has one: the sync service uploads it next.
    if (source) {
      for (const s of sales) {
        if (!s.photoUrl) continue;
        const l = await this.prisma.listing.findFirst({ where: { sourceId: source.id, sourceRef: s.file, deletedAt: null }, select: { propertyId: true } });
        if (l && (await this.prisma.photo.count({ where: { propertyId: l.propertyId } })) === 0) summary.needsPhoto.push({ file: s.file, photoUrl: s.photoUrl });
      }
    }

    const current = new Set(sales.map((s) => s.file));
    for (const l of existing) if (!current.has(l.sourceRef as string) && ['active', 'on_hold'].includes(l.status)) summary.gone.push(l.sourceRef as string);

    this.logger.log(`${DRY ? '[dry run] ' : ''}${src.name}: ${summary.created.length} new, ${summary.updated.length} changed, ${summary.unchanged} unchanged, ${summary.gone.length} gone, ${summary.failed.length} failed`);
    return summary;
  }

  /** Attaches a photo to the listing's property, only if it has none yet (never replaces photos). */
  async attachPhoto(sourceName: string, file: string, filename: string, buffer: Buffer) {
    const source = await this.prisma.source.findUnique({ where: { name: sourceName } });
    const l = source ? await this.prisma.listing.findFirst({ where: { sourceId: source.id, sourceRef: file, deletedAt: null }, select: { propertyId: true } }) : null;
    if (!l) return { attached: false, reason: 'listing not found' };
    if ((await this.prisma.photo.count({ where: { propertyId: l.propertyId } })) > 0) return { attached: false, reason: 'already has a photo' };
    await this.media.uploadPhotos(l.propertyId, [{ originalname: filename, size: buffer.length, buffer } as never], SYSTEM_USER);
    return { attached: true };
  }
}
