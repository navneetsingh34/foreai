// Daily job: read Canyon County's sheriff's sale notices and bring FOREAI up to date.
//   node src/sync.js --dry-run   shows what would change, writes nothing
//   node src/sync.js             does it
// Goes through the backend's own ListingsService/MediaService (compiled in ../backend/dist), so every rule the
// admin panel applies applies here too. A new notice becomes an UNPUBLISHED DRAFT: a person publishes it.
const fs = require('fs');
const path = require('path');
const { listNotices, parseNotice, get, SITE } = require('./notices');

const DRY = process.argv.includes('--dry-run');
const BACKEND = path.resolve(process.env.BACKEND_DIR || path.join(__dirname, '..', '..', 'backend'));
const STATE = path.join(__dirname, '..', 'state');
const SOURCE_NAME = 'Canyon County Sheriff Sale Notices';
const SOURCE = {
  name: SOURCE_NAME, website: `${SITE}/sheriff/civil-records/`, category: 'Sheriff', role: 'listing_source', feedsListingType: 'defaulted_auction',
  accessMethod: 'County WordPress media feed (public); notice PDFs read for details', priority: null, mvp: 'Yes',
  notes: 'Notices of Sheriff\'s Sale for court-ordered foreclosures in Canyon County. robots.txt only blocks /wp-admin/.',
};
const USER = { id: 'admin', staffRole: 'admin' };
const log = (...a) => console.log(...a);
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Boise' }).format(new Date());

async function main() {
  const notices = await listNotices();
  log(`County site: ${notices.length} sale notice(s) found`);

  const req = require('module').createRequire(path.join(BACKEND, 'package.json'));
  process.chdir(BACKEND);
  const { NestFactory } = req('@nestjs/core');
  const { AppModule } = req('./dist/app.module');
  const { ListingsService } = req('./dist/listings/listings.service');
  const { PrismaService } = req('./dist/prisma/prisma.service');
  const { MediaService } = req('./dist/media/media.service');
  const { PDFParse } = req('pdf-parse');
  const seed = req('./dist/seed/seed-data');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const service = app.get(ListingsService);
  const media = app.get(MediaService);
  const db = app.get(PrismaService);
  const summary = { at: new Date().toISOString(), dryRun: DRY, created: [], skipped: [], known: 0, failed: [] };

  try {
    let source = await db.source.findUnique({ where: { name: SOURCE_NAME } });
    if (!source && !DRY) source = (await service.saveSource(null, SOURCE, USER)).source;
    if (!DRY) await db.county.createMany({ data: seed.COUNTIES, skipDuplicates: true });
    const counties = new Map((await db.county.findMany()).map((c) => [c.name, c.id]));
    const known = new Set(source ? (await db.listing.findMany({ where: { sourceId: source.id, sourceRef: { not: null } }, select: { sourceRef: true } })).map((l) => l.sourceRef) : []);

    for (const n of notices) {
      try {
        const buffer = await get(n.url, 'buffer');
        const parser = new PDFParse({ data: buffer });
        const p = parseNotice((await parser.getText()).text);
        const ref = p.sheriffCase;
        if (!ref || !p.saleDate || !p.street || !p.city) { summary.skipped.push({ file: n.filename, why: 'could not read the sale details' }); log(`  SKIP    ${n.filename}: could not read the sale details`); continue; }
        if (known.has(ref)) { summary.known++; continue; }
        if (p.saleDate < today()) { summary.skipped.push({ file: n.filename, why: `sale date ${p.saleDate} already passed` }); log(`  SKIP    ${ref}: sale ${p.saleDate} already passed`); continue; }
        const countyId = counties.get(p.county ?? 'Canyon');
        if (!countyId) { summary.failed.push({ file: n.filename, error: `unknown county ${p.county}` }); continue; }

        log(`  NEW     ${ref}  ${p.street}, ${p.city}  sale ${p.saleDate} ${p.saleTime ?? ''}`);
        if (DRY) { summary.created.push(ref); continue; }

        const created = await service.create({
          confirmDifferentProperty: true,
          property: { addressStreet: p.street, city: p.city, zip: p.zip, countyId, legalDescription: p.legalDescription },
          listing: {
            listingType: 'defaulted_auction', saleType: 'sheriff_sale', status: 'active',
            saleDate: p.saleDate, saleTime: p.saleTime, saleTz: 'America/Boise', saleLocation: p.saleLocation, auctionFormat: 'in_person',
            openingBid: null, openingBidNote: 'Not stated in the notice', redemptionPeriod: '6 months after sale (Idaho Code 11-402)',
            court: p.court, caseNumber: p.courtCase ?? ref,
            sourceId: source.id, sourceUrl: n.url, sourceRef: ref,
            internalNotes: `Imported automatically from the Canyon County sheriff's notice posted ${n.postedAt.slice(0, 10)} (sheriff case ${ref}). Check the details against the notice PDF (attached) before publishing. Sale may be cancelled without notice.`,
          },
          parties: [
            ...(p.plaintiff ? [{ role: 'plaintiff', name: p.plaintiff.slice(0, 200), isPublic: true }] : []),
            ...(p.defendants ? [{ role: 'defendant', name: p.defendants.slice(0, 200), isPublic: false }] : []),
          ],
        }, USER);

        const id = created.listing?.id ?? created.id;
        const row = id ?? (await db.listing.findFirst({ where: { sourceId: source.id, sourceRef: ref, deletedAt: null }, select: { id: true } }))?.id;
        if (row) await media.uploadDocuments(row, [{ originalname: n.filename, size: buffer.length, buffer }], { type: 'sheriff_notice', isPublic: true }, USER);
        summary.created.push(ref);
      } catch (e) {
        const msg = e.response?.message ?? e.message;
        summary.failed.push({ file: n.filename, error: msg });
        log(`  FAILED  ${n.filename}: ${msg}`);
      }
    }
  } finally {
    await app.close();
  }

  log(`Done${DRY ? ' (dry run, nothing written)' : ''}: ${summary.created.length} new, ${summary.known} already imported, ${summary.skipped.length} skipped, ${summary.failed.length} failed`);
  fs.mkdirSync(STATE, { recursive: true });
  fs.writeFileSync(path.join(STATE, DRY ? 'last-dry-run.json' : 'last-run.json'), JSON.stringify(summary, null, 2));
  if (summary.failed.length) process.exitCode = 2;
}

main().catch((e) => { console.error('Sync failed:', e.message); process.exit(1); });
