/*
 * Acceptance test for the admin panel spec (FOREAI Admin Panel Data Spec v1.0, section 11) plus uploads
 * and the public API. Runs against a real backend and a THROWAWAY database (it creates staff and listings).
 *
 *   1. Point DATABASE_URL at an empty database, then: npm run db:deploy && npm run db:seed
 *   2. Start the API with SMTP_HOST empty so emails are printed, logging to a file:
 *        SMTP_HOST= PORT=4100 node dist/main > api.log
 *   3. API_URL=http://localhost:4100/api/v1 LOG_FILE=api.log npm run test:acceptance
 *
 * ADMIN_EMAIL / ADMIN_PASSWORD are read from the environment (.env).
 */
require('dotenv').config({ quiet: true });
const fs = require('fs');
const { PrismaClient } = require('@prisma/client');

const B = process.env.API_URL || 'http://localhost:4100/api/v1';
const LOG = process.env.LOG_FILE;
if (!LOG) throw new Error('Set LOG_FILE to the backend output file (needed to read emailed codes).');
const db = new PrismaClient();

let pass = 0;
let fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && extra ? `  — ${extra}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Minimal cookie-jar client that handles the CSRF double-submit like the admin panel does. */
function client() {
  const jar = {};
  let csrf = null;
  const cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
  const store = (res) => {
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      jar[pair.slice(0, i)] = pair.slice(i + 1);
    }
  };
  async function call(method, path, body) {
    if (method !== 'GET' && !csrf) {
      const r = await fetch(`${B}/auth/csrf-token`, { headers: { cookie: cookie() } });
      store(r);
      csrf = (await r.json()).csrfToken;
    }
    const isForm = body instanceof FormData;
    const res = await fetch(B + path, {
      method,
      headers: { ...(isForm || !body ? {} : { 'content-type': 'application/json' }), cookie: cookie(), ...(csrf ? { 'x-csrf-token': csrf } : {}) },
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    });
    store(res);
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, body: data, type };
  }
  return {
    get: (p) => call('GET', p),
    post: (p, b) => call('POST', p, b),
    put: (p, b) => call('PUT', p, b),
    patch: (p, b) => call('PATCH', p, b),
    del: (p) => call('DELETE', p),
  };
}

const lastMatch = (re) => {
  const all = [...fs.readFileSync(LOG, 'utf8').matchAll(re)];
  return all[all.length - 1]?.[1];
};

async function addStaff(admin, name, email, role) {
  await admin.post('/staff', { name, email, role });
  await sleep(200);
  const password = lastMatch(/Password: (\S+)/g);
  const c = client();
  const r = await c.post('/auth/login', { email, password });
  await sleep(300);
  await c.post('/auth/verify-otp', { challenge: r.body.challenge, code: lastMatch(/verification code is (\d{6})/g) });
  return c;
}

const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 100]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n' +
    '4 0 obj<</Length 58>>stream\nBT /F1 14 Tf 20 40 Td (Notice of Trustee Sale 12 Test St) Tj ET\nendstream endobj\n' +
    '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF',
);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const form = (files, fields = {}) => {
  const f = new FormData();
  for (const [name, buf] of files) f.append('files', new Blob([buf]), name);
  for (const [k, v] of Object.entries(fields)) f.append(k, String(v));
  return f;
};

(async () => {
  const admin = client();
  const login = await admin.post('/auth/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  if (login.status !== 200) throw new Error(`Admin login failed: ${JSON.stringify(login.body)}`);

  // ---------- seed ----------
  const { body: lk } = await admin.get('/lookups');
  const county = (n) => lk.counties.find((c) => c.name === n);
  const source = (n) => lk.sources.find((s) => s.name === n);
  check('44 counties and 28 sources seeded', lk.counties.length === 44 && lk.sources.length === 28);
  check('Kootenai defaults to Pacific, Ada to Mountain', county('Kootenai').defaultTz === 'America/Los_Angeles' && county('Ada').defaultTz === 'America/Boise');

  const editor = await addStaff(admin, 'Eddie Editor', 'editor@example.com', 'editor');
  const reviewer = await addStaff(admin, 'Rita Reviewer', 'reviewer@example.com', 'reviewer');

  const base = (over = {}) => ({
    property: { addressStreet: '12 Test Street', city: 'Boise', countyId: county('Ada').id, ...over.property },
    listing: {
      listingType: 'defaulted_auction', saleType: 'trustee_sale', auctionFormat: 'in_person',
      sourceId: source('Pioneer Lender Trustee Services').id, sourceUrl: 'https://pioneerlts.com/foreclosure-calendar/',
      openingBid: null, ...over.listing,
    },
    parties: over.parties ?? [],
  });

  // ---------- checklist items ----------
  const draft = await editor.post('/listings', base());
  const id = draft.body.listing?.id;
  check('a draft with only an address (plus required lookups) saves', draft.status === 201, JSON.stringify(draft.body));
  check('opening bid left empty is stored as NULL, never 0', draft.body.listing?.openingBid === null);
  const incomplete = await reviewer.post(`/listings/${id}/publish`);
  check('publishing an incomplete listing fails and lists the missing fields', incomplete.status === 422 && /^Missing:/.test(incomplete.body.message));

  const m = await editor.get(`/properties/match?countyId=${county('Ada').id}&parcel=R0406020075`);
  check('parcel R0406020075 in Ada finds the existing property', m.body.matches?.[0]?.reason === 'parcel');
  const dupe = await editor.post('/listings', base({ property: { addressStreet: '1 Other Rd', parcelNumber: 'R0406020075' } }));
  check('a new property with an existing parcel is refused', dupe.status === 409);

  const gap = (await db.property.findFirst({ where: { addressStreet: '4622 Gap Creek Ave' } })).id;
  const second = await editor.post('/listings', { ...base({ property: { addressStreet: '4622 Gap Creek Ave', city: 'Caldwell', countyId: county('Canyon').id } }), propertyId: gap });
  check('a second active auction on the same property is rejected', second.status === 409 && second.body.code === 'open_auction_exists');

  await editor.put(`/listings/${id}`, base({ listing: { saleDate: '2026-12-10', saleTime: '10:00', saleTz: 'America/Boise' } }));
  const moved = await editor.put(`/listings/${id}`, base({ listing: { saleDate: '2026-12-17', saleTime: '10:00', saleTz: 'America/Boise' } }));
  check('changing sale_date writes a listing_events row', moved.body.events?.some((e) => e.field === 'sale_date' && e.oldValue === '2026-12-10' && e.newValue === '2026-12-17'));

  const reverted = lk.rules.statusSuggestions.find((r) => r.match.some((x) => 'reverted to lender'.includes(x)));
  check('"Reverted to Lender" suggests sold and prompts for an REO listing', reverted?.status === 'sold' && reverted.promptForeclosure === true);

  // ---------- uploads ----------
  const complete = base({
    property: { zip: '83702', parcelNumber: 'R9999999999', ownerOfRecord: 'Secret Owner LLC' },
    listing: {
      saleDate: '2026-12-17', saleTime: '10:00', saleTz: 'America/Boise', fileNumber: 'TS-1',
      saleLocation: 'Ada County Courthouse, 200 W Front St, Boise, ID 83702', internalNotes: 'staff-only note',
    },
    parties: [{ role: 'trustee', name: 'Pioneer Lender Trustee Services' }, { role: 'borrower', name: 'Private Borrower' }],
  });
  const saved = await editor.put(`/listings/${id}`, complete);
  const propertyId = saved.body.property.id;
  const fake = await editor.post(`/listings/${id}/documents`, form([['notice.pdf', Buffer.from('MZ not a pdf')]], { type: 'notice_of_trustee_sale' }));
  check('an upload that is not really a PDF is rejected', fake.status === 400);
  const up = await editor.post(`/listings/${id}/documents`, form([['Notice of sale.pdf', PDF]], { type: 'notice_of_trustee_sale' }));
  check('notice PDF uploads', up.status === 201 && up.body.documents.length === 1, JSON.stringify(up.body));
  const priv = await editor.post(`/listings/${id}/documents`, form([['internal.png', PNG]], { type: 'other', isPublic: 'false' }));
  check('a private document uploads', priv.status === 201 && priv.body.documents.some((d) => !d.isPublic));
  let textLength = null;
  for (let i = 0; i < 20 && !textLength; i++) {
    await sleep(250);
    textLength = (await editor.get(`/listings/${id}/documents`)).body.documents.find((d) => d.mime === 'application/pdf')?.textLength;
  }
  const extracted = await db.document.findFirst({ where: { listingId: id, mime: 'application/pdf' } });
  check('PDF text is extracted in the background', /Trustee Sale 12 Test St/.test(extracted?.extractedText ?? ''), extracted?.extractedText);
  const photo = await editor.post(`/properties/${propertyId}/photos`, form([['front.png', PNG], ['back.png', PNG]]));
  check('photos upload', photo.status === 201 && photo.body.photos.length === 2);
  const reordered = await editor.patch(`/properties/${propertyId}/photos/order`, { ids: photo.body.photos.map((p) => p.id).reverse() });
  check('photos can be reordered', reordered.body.photos?.[0]?.id === photo.body.photos[1].id);
  const file = await editor.get(`/photos/${photo.body.photos[0].id}/file`);
  check('staff can view an uploaded photo', file.status === 200 && file.type === 'image/png');

  // ---------- roles + publish ----------
  const detail = (await editor.get(`/listings/${id}`)).body;
  check('the complete listing is publishable', detail.checklist.canPublish, detail.checklist.missing.join(' | '));
  check('an editor cannot publish', (await editor.post(`/listings/${id}/publish`)).status === 403);
  const pub = await reviewer.post(`/listings/${id}/publish`);
  check("a reviewer can publish someone else's listing", pub.status === 200 && pub.body.listing.published);
  const own = await reviewer.post('/listings', base({ property: { addressStreet: '77 Reviewer Ln' } }));
  check("a reviewer can't publish their own listing", (await reviewer.post(`/listings/${own.body.listing.id}/publish`)).status === 403);

  // ---------- staleness ----------
  await db.listing.update({ where: { id: own.body.listing.id }, data: { lastVerifiedAt: new Date(Date.now() - 8 * 86_400_000) } });
  check('an active auction not verified for 8 days shows "Needs re-check"', (await admin.get('/listings?flag=needs_recheck')).body.items.some((i) => i.id === own.body.listing.id));

  // ---------- public API ----------
  const anon = client();
  const list = await anon.get('/public/listings');
  check('the public list shows the published listing', list.status === 200 && list.body.items.some((i) => i.id === id));
  check('the public list hides drafts', !list.body.items.some((i) => i.id === own.body.listing.id));
  const pd = await anon.get(`/public/listings/${id}`);
  const raw = JSON.stringify(pd.body);
  check('public detail never returns borrower names', pd.status === 200 && !raw.includes('Private Borrower') && pd.body.parties.some((p) => p.role === 'trustee'));
  check('public detail never returns owner_of_record or internal_notes', !raw.includes('Secret Owner') && !raw.includes('staff-only note') && !raw.includes('ownerOfRecord') && !raw.includes('internalNotes'));
  check('public detail lists only public documents', pd.body.documents.length === 1 && pd.body.documents[0].mime === 'application/pdf');
  check('a public document can be downloaded', (await anon.get(`/public/documents/${pd.body.documents[0].id}`)).status === 200);
  const privId = priv.body.documents.find((d) => !d.isPublic).id;
  check('a private document cannot be downloaded publicly', (await anon.get(`/public/documents/${privId}`)).status === 404);
  check('the card photo is the first photo and is public', pd.body.photoId === reordered.body.photos[0].id && (await anon.get(`/public/photos/${pd.body.photoId}`)).status === 200);
  check('a draft listing is 404 publicly', (await anon.get(`/public/listings/${own.body.listing.id}`)).status === 404);
  check('staff routes need sign-in', (await anon.get('/listings')).status === 401);

  await admin.patch(`/listings/${id}/status`, { status: 'withdrawn' });
  check('a withdrawn listing disappears from the public site', (await anon.get(`/public/listings/${id}`)).status === 404);
  check("its photos stop being public", (await anon.get(`/public/photos/${pd.body.photoId}`)).status === 404);

  // ---------- property page, sources, delete ----------
  const prop = await editor.get(`/properties/${propertyId}`);
  check('the property page returns its photos and listing timeline', prop.body.photos?.length === 2 && prop.body.listings?.length === 1);
  const srcs = await editor.get('/sources');
  check('the sources page counts listings per source', srcs.body.sources.find((s) => s.name === 'Pioneer Lender Trustee Services').listingCount >= 2);
  check('only the admin can add sources', (await editor.post('/sources', { name: 'X', website: 'https://x.test', category: 'Other', role: 'enrichment' })).status === 403);
  check('the admin can add a source', (await admin.post('/sources', { name: 'Test Source', website: 'https://x.test', category: 'Other', role: 'enrichment' })).status === 201);
  check('an editor cannot delete a listing', (await editor.del(`/listings/${own.body.listing.id}`)).status === 403);
  await admin.del(`/listings/${own.body.listing.id}`);
  const gone = await db.listing.findUnique({ where: { id: own.body.listing.id } });
  check('deleting a listing is a soft delete', gone.deletedAt !== null && (await admin.get(`/listings/${own.body.listing.id}`)).status === 404);
  const actions = (await db.auditLog.groupBy({ by: ['action'], _count: true })).map((a) => a.action);
  check('audit log has create, update, publish and delete', ['create', 'update', 'publish', 'delete'].every((a) => actions.includes(a)));

  console.log(`\n${pass} passed, ${fail} failed`);
  await db.$disconnect();
  process.exit(fail ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  await db.$disconnect();
  process.exit(1);
});
