import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PDFParse } from 'pdf-parse';
import { RequestUser } from '../common/types/request-user.interface';
import { PrismaService } from '../prisma/prisma.service';
import { fromDbDate } from '../listings/values';
import { sniff, StorageService } from './storage.service';

const MB = 1024 * 1024;
/** Spec 5.3: documents are PDF/JPG/PNG up to 25 MB; photos JPG/PNG/WEBP up to 10 MB. */
export const DOCUMENT_MAX_BYTES = 25 * MB;
export const PHOTO_MAX_BYTES = 10 * MB;
const DOCUMENT_MIMES = ['application/pdf', 'image/jpeg', 'image/png'];
const PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp'];

export interface UploadedFile {
  originalname: string;
  buffer: Buffer;
  size: number;
}

export interface DocumentMeta {
  type: string;
  recordedDate?: string | null;
  instrumentNumber?: string | null;
  isPublic?: boolean;
}

const documentSelect = {
  id: true,
  type: true,
  filename: true,
  mime: true,
  sizeBytes: true,
  recordedDate: true,
  instrumentNumber: true,
  isPublic: true,
  createdAt: true,
  uploadedBy: { select: { name: true } },
} satisfies Prisma.DocumentSelect;

@Injectable()
export class MediaService implements OnApplicationBootstrap {
  private readonly logger = new Logger(MediaService.name);
  private readonly extracting = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** Picks up PDFs whose text extraction never finished (e.g. the server restarted mid-job). */
  async onApplicationBootstrap() {
    try {
      const pending = await this.prisma.document.findMany({
        where: { mime: 'application/pdf', extractedText: null },
        select: { id: true },
        take: 500,
      });
      pending.forEach((d) => this.queueExtraction(d.id));
    } catch (err) {
      this.logger.warn(`Could not resume text extraction: ${err instanceof Error ? err.message : err}`);
    }
  }

  // ---------- documents (per listing) ----------

  async listDocuments(listingId: string) {
    const [docs, lengths] = await Promise.all([
      this.prisma.document.findMany({ where: { listingId }, select: documentSelect, orderBy: { createdAt: 'asc' } }),
      this.prisma.$queryRaw<{ id: string; len: number | null }[]>`
        SELECT id::text AS id, length(extracted_text) AS len FROM documents WHERE listing_id = ${listingId}::uuid`,
    ]);
    const len = new Map(lengths.map((r) => [r.id, r.len === null ? null : Number(r.len)]));
    return docs.map((d) => ({
      ...d,
      recordedDate: fromDbDate(d.recordedDate),
      uploadedBy: d.uploadedBy?.name ?? null,
      // null = still extracting (PDF) or not applicable (image); 0 = no text found (likely a scan).
      textLength: d.mime === 'application/pdf' ? (len.get(d.id) ?? null) : undefined,
    }));
  }

  async uploadDocuments(listingId: string, files: UploadedFile[], meta: DocumentMeta, user: RequestUser) {
    const listing = await this.prisma.listing.findFirst({ where: { id: listingId, deletedAt: null }, select: { id: true } });
    if (!listing) throw new NotFoundException('Listing not found');
    const checked = this.check(files, DOCUMENT_MIMES, DOCUMENT_MAX_BYTES, 'PDF, JPG or PNG', '25 MB');

    const created: string[] = [];
    for (const f of checked) {
      const storageKey = await this.storage.save('documents', f.ext, f.buffer);
      const doc = await this.prisma.$transaction(async (tx) => {
        const d = await tx.document.create({
          data: {
            listingId,
            type: meta.type as Prisma.DocumentCreateInput['type'],
            storageKey,
            filename: f.filename,
            mime: f.mime,
            sizeBytes: f.buffer.length,
            recordedDate: meta.recordedDate ? new Date(`${meta.recordedDate}T00:00:00.000Z`) : null,
            instrumentNumber: meta.instrumentNumber ?? null,
            isPublic: meta.isPublic ?? true,
            uploadedById: user.id,
          },
        });
        await audit(tx, user, 'create', 'document', d.id, { listingId, filename: f.filename, type: meta.type });
        return d;
      });
      created.push(doc.id);
      if (f.mime === 'application/pdf') this.queueExtraction(doc.id);
    }
    return { created: created.length, documents: await this.listDocuments(listingId) };
  }

  async updateDocument(id: string, patch: Partial<DocumentMeta>, user: RequestUser) {
    const before = await this.prisma.document.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Document not found');
    const data: Prisma.DocumentUpdateInput = {};
    if (patch.type !== undefined) data.type = patch.type as Prisma.DocumentUpdateInput['type'];
    if (patch.isPublic !== undefined) data.isPublic = patch.isPublic;
    if (patch.instrumentNumber !== undefined) data.instrumentNumber = patch.instrumentNumber;
    if (patch.recordedDate !== undefined) {
      data.recordedDate = patch.recordedDate ? new Date(`${patch.recordedDate}T00:00:00.000Z`) : null;
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.document.update({ where: { id }, data });
      await audit(tx, user, 'update', 'document', id, patch);
    });
    return { documents: await this.listDocuments(before.listingId) };
  }

  async deleteDocument(id: string, user: RequestUser) {
    const doc = await this.prisma.document.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException('Document not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.document.delete({ where: { id } });
      await audit(tx, user, 'delete', 'document', id, { listingId: doc.listingId, filename: doc.filename });
    });
    await this.storage.remove(doc.storageKey);
    return { documents: await this.listDocuments(doc.listingId) };
  }

  async documentFile(id: string) {
    const doc = await this.prisma.document.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException('Document not found');
    return { stream: await this.storage.stream(doc.storageKey), mime: doc.mime, filename: doc.filename };
  }

  // ---------- photos (per property) ----------

  listPhotos(propertyId: string) {
    return this.prisma.photo.findMany({
      where: { propertyId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, caption: true, sortOrder: true, createdAt: true },
    });
  }

  /**
   * How many photos of this property still have their file. Rows whose file is gone (a host that wiped its disk) are
   * removed, so the property shows "photo coming soon" instead of a broken image and an importer can add the photo again.
   */
  async livePhotoCount(propertyId: string): Promise<number> {
    const photos = await this.prisma.photo.findMany({ where: { propertyId }, select: { id: true, storageKey: true } });
    let live = 0;
    for (const p of photos) {
      if (await this.storage.exists(p.storageKey)) live++;
      else await this.prisma.photo.delete({ where: { id: p.id } });
    }
    return live;
  }

  async uploadPhotos(propertyId: string, files: UploadedFile[], user: RequestUser) {
    const property = await this.prisma.property.findFirst({ where: { id: propertyId, deletedAt: null }, select: { id: true } });
    if (!property) throw new NotFoundException('Property not found');
    const checked = this.check(files, PHOTO_MIMES, PHOTO_MAX_BYTES, 'JPG, PNG or WEBP', '10 MB');

    const last = await this.prisma.photo.aggregate({ where: { propertyId }, _max: { sortOrder: true } });
    let order = (last._max.sortOrder ?? -1) + 1;
    for (const f of checked) {
      const storageKey = await this.storage.save('photos', f.ext, f.buffer);
      await this.prisma.$transaction(async (tx) => {
        const p = await tx.photo.create({ data: { propertyId, storageKey, sortOrder: order++ } });
        await audit(tx, user, 'create', 'photo', p.id, { propertyId, filename: f.filename });
      });
    }
    return { photos: await this.listPhotos(propertyId) };
  }

  /** Saves a new order; the first photo is the card image. */
  async reorderPhotos(propertyId: string, ids: string[], user: RequestUser) {
    const photos = await this.prisma.photo.findMany({ where: { propertyId }, select: { id: true } });
    const known = new Set(photos.map((p) => p.id));
    if (ids.length !== known.size || !ids.every((id) => known.has(id))) {
      throw new BadRequestException('The photo list changed. Reload and try again.');
    }
    await this.prisma.$transaction(async (tx) => {
      for (const [i, id] of ids.entries()) await tx.photo.update({ where: { id }, data: { sortOrder: i } });
      await audit(tx, user, 'update', 'property', propertyId, { photoOrder: ids });
    });
    return { photos: await this.listPhotos(propertyId) };
  }

  async updatePhoto(id: string, caption: string | null, user: RequestUser) {
    const photo = await this.prisma.photo.findUnique({ where: { id } });
    if (!photo) throw new NotFoundException('Photo not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.photo.update({ where: { id }, data: { caption } });
      await audit(tx, user, 'update', 'photo', id, { caption: [photo.caption, caption] });
    });
    return { photos: await this.listPhotos(photo.propertyId) };
  }

  async deletePhoto(id: string, user: RequestUser) {
    const photo = await this.prisma.photo.findUnique({ where: { id } });
    if (!photo) throw new NotFoundException('Photo not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.photo.delete({ where: { id } });
      await audit(tx, user, 'delete', 'photo', id, { propertyId: photo.propertyId });
    });
    await this.storage.remove(photo.storageKey);
    return { photos: await this.listPhotos(photo.propertyId) };
  }

  async photoFile(id: string) {
    const photo = await this.prisma.photo.findUnique({ where: { id } });
    if (!photo) throw new NotFoundException('Photo not found');
    return { stream: await this.storage.stream(photo.storageKey), mime: mimeFromKey(photo.storageKey) };
  }

  // ---------- helpers ----------

  private check(files: UploadedFile[] | undefined, mimes: string[], maxBytes: number, kinds: string, maxLabel: string) {
    if (!files?.length) throw new BadRequestException('Choose at least one file');
    return files.map((f) => {
      const filename = cleanFilename(f.originalname);
      if (f.size > maxBytes) throw new PayloadTooLargeException(`${filename} is larger than ${maxLabel}`);
      const type = sniff(f.buffer);
      if (!type || !mimes.includes(type.mime)) throw new BadRequestException(`${filename} isn't a ${kinds} file`);
      return { ...type, filename, buffer: f.buffer };
    });
  }

  /**
   * Spec section 8 "Documents for AI": pulls text out of a PDF in the background so the per-property Q&A
   * can use it later. Stores '' when the PDF has no text layer (a scan; would need OCR).
   */
  private queueExtraction(documentId: string) {
    if (this.extracting.has(documentId)) return;
    this.extracting.add(documentId);
    setImmediate(() => {
      this.extract(documentId)
        .catch((err) => this.logger.warn(`Text extraction failed for ${documentId}: ${err instanceof Error ? err.message : err}`))
        .finally(() => this.extracting.delete(documentId));
    });
  }

  private async extract(documentId: string) {
    const doc = await this.prisma.document.findUnique({ where: { id: documentId }, select: { storageKey: true } });
    if (!doc) return;
    let text = '';
    const parser = new PDFParse({ data: await this.storage.read(doc.storageKey) });
    try {
      const result = await parser.getText();
      text = result.text
        .replace(/^-- \d+ of \d+ --$/gm, '')
        .replace(/\u0000/g, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    } catch (err) {
      this.logger.warn(`Could not read text from ${documentId}: ${err instanceof Error ? err.message : err}`);
    } finally {
      await parser.destroy();
    }
    await this.prisma.document.updateMany({ where: { id: documentId }, data: { extractedText: text } });
  }
}

function audit(tx: Prisma.TransactionClient, user: RequestUser, action: string, entity: string, entityId: string, diff: unknown) {
  return tx.auditLog.create({
    data: { userId: user.id, action, entity, entityId, diff: JSON.parse(JSON.stringify(diff ?? null)) ?? Prisma.DbNull },
  });
}

/** Keeps a readable original name without paths or control characters. */
function cleanFilename(name: string) {
  // Multer decodes multipart filenames as latin1; re-read them as UTF-8.
  const utf8 = Buffer.from(name || 'file', 'latin1').toString('utf8');
  const base = utf8.split(/[\\/]/).pop() || 'file';
  return base.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 200) || 'file';
}

function mimeFromKey(key: string) {
  if (key.endsWith('.png')) return 'image/png';
  if (key.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
