// Daily job: read the Pioneer foreclosure calendar and bring FOREAI up to date.
//   node src/sync.js --dry-run   shows what would change, writes nothing
//   node src/sync.js             does it
// It goes through the backend's own ListingsService (compiled in ../backend/dist), so every rule the
// admin panel applies applies here too. New sales are created as UNPUBLISHED DRAFTS: a person publishes them.
const fs = require('fs');
const path = require('path');
const { fetchCalendarHtml, parseCalendar, URL: CALENDAR_URL } = require('./calendar');

const DRY = process.argv.includes('--dry-run');
const BACKEND = path.resolve(process.env.BACKEND_DIR || path.join(__dirname, '..', '..', 'backend'));
const STATE = path.join(__dirname, '..', 'state');
// Test mode (PIONEER_URL set) files listings under their own source, so they never mix with the real Pioneer ones.
const TEST_MODE = !!process.env.PIONEER_URL;
const SOURCE_NAME = TEST_MODE ? 'Pioneer Test Site (local)' : 'Pioneer Lender Trustee Services';
const COUNTY_FIXES = { Boneville: 'Bonneville' }; // typo on Pioneer's page
const USER = { id: 'admin', staffRole: 'admin' };

const log = (...a) => console.log(...a);
const num = (v) => (v == null ? null : Number(v));
const isoDate = (d) => (d ? d.toISOString().slice(0, 10) : null);
const hhmm = (d) => (d ? d.toISOString().slice(11, 16) : null);

async function main() {
  // 1. Read the page. If it looks wrong, stop before touching anything.
  const { sales, problems, total } = parseCalendar(await fetchCalendarHtml());
  log(`Calendar: ${total} entries, ${sales.length} read, ${problems.length} unreadable`);
  for (const p of problems) log('  unreadable', p.file, '-', p.error);
  if (!sales.length || problems.length > total / 2) throw new Error('The calendar looks different from what this job expects. Nothing was changed.');

  // 2. Open the backend (needs `npm run build` in backend/ once).
  const req = require('module').createRequire(path.join(BACKEND, 'package.json'));
  process.chdir(BACKEND); // the backend reads its .env from the folder it runs in
  const { NestFactory } = req('@nestjs/core');
  const { AppModule } = req('./dist/app.module');
  const { ListingsService } = req('./dist/listings/listings.service');
  const { PrismaService } = req('./dist/prisma/prisma.service');
  const { STATUS_SUGGESTIONS } = req('./dist/listings/listing-rules');
  const seed = req('./dist/seed/seed-data');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const service = app.get(ListingsService);
  const db = app.get(PrismaService);
  const { MediaService } = req('./dist/media/media.service');
  const media = app.get(MediaService);
  const summary = { at: new Date().toISOString(), dryRun: DRY, created: [], updated: [], unchanged: 0, gone: [], failed: [] };

  try {
    const seedSource = TEST_MODE
      ? { name: SOURCE_NAME, website: CALENDAR_URL, category: 'Test', role: 'listing_source', feedsListingType: 'defaulted_auction', accessMethod: 'Local test site', priority: null, mvp: null, notes: 'Local stand-in for Pioneer, used to test the sync.' }
      : seed.SOURCES.find((s) => s.name === SOURCE_NAME);
    let source = await db.source.findUnique({ where: { name: SOURCE_NAME } });
    if (!source && !DRY) source = (await service.saveSource(null, seedSource, USER)).source;
    if (!DRY) await db.county.createMany({ data: seed.COUNTIES, skipDuplicates: true });
    const counties = new Map((await db.county.findMany()).map((c) => [c.name, c.id]));

    // The platform's own wording rules decide the status ("Bankruptcy Hold" -> on_hold, ...).
    const statusFor = (raw) => STATUS_SUGGESTIONS.find((r) => r.match.some((m) => raw.toLowerCase().includes(m)))?.status ?? 'active';

    const existing = source
      ? await db.listing.findMany({ where: { sourceId: source.id, deletedAt: null, sourceRef: { not: null } } })
      : [];
    const byRef = new Map(existing.map((l) => [l.sourceRef, l]));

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
        log(`  NEW     ${s.file}  ${s.street}, ${s.city}  sale ${s.saleDate}  ${s.result}`);
        if (DRY) { summary.created.push(s.file); continue; }
        try {
          await service.create({
            confirmDifferentProperty: true,
            property: { addressStreet: s.street, city: s.city, zip: s.zip, countyId },
            listing: {
              listingType: 'defaulted_auction', saleType: 'trustee_sale', status, sourceStatusRaw: s.result,
              saleDate: s.saleDate, saleTime: s.saleTime, saleTz: s.timezone, saleLocation: s.location, auctionFormat: 'in_person',
              openingBid: s.openingBid, openingBidNote: s.openingBid == null ? s.openingBidRaw : null, redemptionPeriod: 'None',
              fileNumber: s.file, nodRecordedDate: s.nodDate, nodInstrument: s.nodInstrument, amountOwing: s.amountOwing, amountOwingAsOf: s.nodDate,
              sourceId: source.id, sourceUrl: CALENDAR_URL, sourceRef: s.file, internalNotes: notes.join(' '),
            },
            parties: [{ role: 'trustee', name: SOURCE_NAME, isPublic: true }],
          }, USER);
          summary.created.push(s.file);
        } catch (e) {
          summary.failed.push({ file: s.file, error: e.response?.message ?? e.message });
          log(`  FAILED  ${s.file}: ${e.response?.message ?? e.message}`);
        }
        continue;
      }

      // Already known: record only what changed at the source, and keep the history.
      const changes = [];
      const check = (field, before, after) => { if (String(before ?? '') !== String(after ?? '')) changes.push({ field, before: before ?? null, after: after ?? null }); };
      check('saleDate', isoDate(old.saleDate), s.saleDate);
      check('saleTime', hhmm(old.saleTime), s.saleTime);
      check('openingBid', num(old.openingBid), s.openingBid);
      check('amountOwing', num(old.amountOwing), s.amountOwing);
      const statusChanged = (old.sourceStatusRaw ?? '') !== s.result;
      if (!changes.length && !statusChanged) { summary.unchanged++; continue; }
      log(`  CHANGED ${s.file}  ${[...changes.map((c) => `${c.field} ${c.before} -> ${c.after}`), statusChanged ? `status "${old.sourceStatusRaw}" -> "${s.result}"` : ''].filter(Boolean).join('; ')}`);
      summary.updated.push({ file: s.file, changes, status: statusChanged ? [old.sourceStatusRaw, s.result] : null });
      if (DRY) continue;

      const data = {};
      if (changes.some((c) => c.field === 'saleDate')) data.saleDate = new Date(`${s.saleDate}T00:00:00.000Z`);
      if (changes.some((c) => c.field === 'saleTime')) data.saleTime = new Date(`1970-01-01T${s.saleTime}:00.000Z`);
      if (changes.some((c) => c.field === 'openingBid')) data.openingBid = s.openingBid;
      if (changes.some((c) => c.field === 'amountOwing')) data.amountOwing = s.amountOwing;
      if (statusChanged) data.sourceStatusRaw = s.result;
      await db.listing.update({ where: { id: old.id }, data });
      for (const c of changes) {
        await db.listingEvent.create({ data: { listingId: old.id, field: c.field, oldValue: c.before == null ? null : String(c.before), newValue: c.after == null ? null : String(c.after), note: 'Pioneer calendar sync', changedById: null } });
      }
      // Platform status follows the source's wording, but only when the source's wording changed.
      if (statusChanged && old.status !== status) await service.setStatus(old.id, status, `Pioneer calendar now says "${s.result}"`, USER);
    }

    // Photos: attach the calendar's photo to any imported listing that has none yet (never replaces existing photos).
    summary.photos = [];
    for (const s of sales) {
      if (!s.photoUrl || new URL(s.photoUrl).origin !== new URL(CALENDAR_URL).origin) continue;
      const l = await db.listing.findFirst({ where: { sourceId: source?.id, sourceRef: s.file, deletedAt: null }, select: { propertyId: true } });
      if (!l || (await db.photo.count({ where: { propertyId: l.propertyId } })) > 0) continue;
      if (DRY) { log(`  PHOTO   ${s.file}  would download ${s.photoUrl.split('/').pop()}`); summary.photos.push(s.file); continue; }
      try {
        const res = await fetch(s.photoUrl, { headers: { 'User-Agent': 'FOREAI-PioneerSync/1.0 (daily, one request)' }, signal: AbortSignal.timeout(180_000) });
        if (!res.ok) throw new Error(`photo answered ${res.status}`);
        const buffer = Buffer.from(await res.arrayBuffer());
        await media.uploadPhotos(l.propertyId, [{ originalname: s.photoUrl.split('/').pop(), size: buffer.length, buffer }], USER);
        summary.photos.push(s.file);
        log(`  PHOTO   ${s.file}  attached`);
      } catch (e) {
        summary.failed.push({ file: s.file, error: `photo: ${e.response?.message ?? e.message}` });
      }
    }

    // Listings we imported that the calendar no longer shows. Reported, never removed automatically.
    const current = new Set(sales.map((s) => s.file));
    for (const l of existing) if (!current.has(l.sourceRef) && ['active', 'on_hold'].includes(l.status)) summary.gone.push(l.sourceRef);
    if (summary.gone.length) log(`  Not on the calendar any more (check these by hand): ${summary.gone.join(', ')}`);
  } finally {
    await app.close();
  }

  log(`Done${DRY ? ' (dry run, nothing written)' : ''}: ${summary.created.length} new, ${summary.updated.length} changed, ${summary.unchanged} unchanged, ${summary.gone.length} gone, ${summary.failed.length} failed`);
  fs.mkdirSync(STATE, { recursive: true });
  fs.writeFileSync(path.join(STATE, DRY ? 'last-dry-run.json' : 'last-run.json'), JSON.stringify(summary, null, 2));
  if (summary.failed.length) process.exitCode = 2;
}

main().catch((e) => { console.error('Sync failed:', e.message); process.exit(1); });
