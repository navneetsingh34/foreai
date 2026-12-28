// One import run: read the Pioneer calendar, send the sales to the FOREAI backend, then upload missing photos.
// Standalone: it needs only the backend's public address (BACKEND_URL) and the shared IMPORT_TOKEN. It never touches the database.
require('./env');
const { fetchCalendarHtml, parseCalendar, URL: CALENDAR_URL } = require('./calendar');

const USER_AGENT = 'FOREAI-PioneerSync/1.0 (daily, one request)';
const REAL_SOURCE = { name: 'Pioneer Lender Trustee Services', website: 'https://pioneerlts.com/foreclosure-calendar/', category: 'Trustee', role: 'listing_source', feedsListingType: 'defaulted_auction', notes: 'Address, file no., county, NOD date + PDF, NOD amount, sale date/time/zone, location, opening bid, result, photo' };
// Test mode (PIONEER_URL set): its own source, so test listings never mix with the real ones.
const TEST_SOURCE = { name: 'Pioneer Test Site (local)', website: CALENDAR_URL, category: 'Test', role: 'listing_source', feedsListingType: 'defaulted_auction', accessMethod: 'Local test site', notes: 'Local stand-in for Pioneer, used to test the sync.' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function backend(path, init = {}, { timeout = 120_000, tries = 3 } = {}) {
  const base = (process.env.BACKEND_URL || '').replace(/\/$/, '');
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(`${base}/api/v1${path}`, { ...init, headers: { 'x-import-token': process.env.IMPORT_TOKEN, ...(init.headers || {}) }, signal: AbortSignal.timeout(timeout) });
      const text = await res.text();
      if (!res.ok) { const e = new Error(`backend answered ${res.status}: ${text.slice(0, 200)}`); e.status = res.status; throw e; }
      return text ? JSON.parse(text) : {};
    } catch (e) {
      last = e;
      if (e.status && e.status < 500) break; // a refusal won't improve by retrying
      await sleep(3000 * i);
    }
  }
  throw last;
}

/** A sleeping free-tier backend needs up to a minute to wake: ask until it answers. */
async function wakeBackend(log) {
  const base = (process.env.BACKEND_URL || '').replace(/\/$/, '');
  for (let i = 1; i <= 8; i++) {
    try { const r = await fetch(`${base}/api/v1/health`, { signal: AbortSignal.timeout(30_000) }); if (r.ok) return; } catch { /* still asleep */ }
    log(`  waiting for the backend to wake up (${i}/8)…`);
    await sleep(8000);
  }
  throw new Error('The backend did not answer');
}

async function run({ dryRun = false, log = console.log } = {}) {
  if (!process.env.BACKEND_URL || !process.env.IMPORT_TOKEN) throw new Error('BACKEND_URL and IMPORT_TOKEN must be set');
  const testMode = !!process.env.PIONEER_URL;
  const source = testMode ? TEST_SOURCE : REAL_SOURCE;

  // 1. Read the page. If it looks wrong, stop before touching anything.
  const { sales, problems, total } = parseCalendar(await fetchCalendarHtml());
  log(`Calendar: ${total} entries, ${sales.length} read, ${problems.length} unreadable`);
  for (const p of problems) log('  unreadable', p.file, '-', p.error);
  if (!sales.length || problems.length > total / 2) throw new Error('The calendar looks different from what this job expects. Nothing was changed.');

  // 2. Hand the sales to the backend, which applies them with its own rules (new = unpublished draft).
  await wakeBackend(log);
  const summary = await backend('/internal/import/pioneer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ source, sales, dryRun }) });
  for (const f of summary.created) log(`  NEW     ${f}`);
  for (const u of summary.updated) log(`  CHANGED ${u.file}  ${[...u.changes.map((c) => `${c.field} ${c.before} -> ${c.after}`), u.status ? `status "${u.status[0]}" -> "${u.status[1]}"` : ''].filter(Boolean).join('; ')}`);
  if (summary.gone.length) log(`  Not on the calendar any more (check these by hand): ${summary.gone.join(', ')}`);

  // 3. Photos for listings that have none (the backend never replaces an existing photo).
  summary.photos = [];
  for (const n of summary.needsPhoto) {
    if (new URL(n.photoUrl).origin !== new URL(CALENDAR_URL).origin) continue; // only the calendar's own host
    if (dryRun) { log(`  PHOTO   ${n.file}  would download ${n.photoUrl.split('/').pop()}`); continue; }
    try {
      const res = await fetch(n.photoUrl, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(180_000) });
      if (!res.ok) throw new Error(`photo answered ${res.status}`);
      const buffer = Buffer.from(await res.arrayBuffer());
      const out = await backend(`/internal/import/pioneer/photo/${encodeURIComponent(n.file)}?source=${encodeURIComponent(source.name)}&name=${encodeURIComponent(n.photoUrl.split('/').pop())}`, { method: 'POST', headers: { 'Content-Type': res.headers.get('content-type') || 'application/octet-stream' }, body: buffer }, { timeout: 180_000, tries: 2 });
      if (out.attached) { summary.photos.push(n.file); log(`  PHOTO   ${n.file}  attached`); }
    } catch (e) {
      summary.failed.push({ file: n.file, error: `photo: ${e.message}` });
    }
  }

  log(`Done${dryRun ? ' (dry run, nothing written)' : ''}: ${summary.created.length} new, ${summary.updated.length} changed, ${summary.unchanged} unchanged, ${summary.gone.length} gone, ${summary.failed.length} failed`);
  return summary;
}

module.exports = { run };
