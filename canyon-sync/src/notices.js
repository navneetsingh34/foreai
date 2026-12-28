// Finds Canyon County sheriff's sale notices (NOSS PDFs) and reads the sale details out of them.
// Source: the county's public WordPress media feed. robots.txt only blocks /wp-admin/.
// Everything here is read-only: it never writes to the database.

const SITE = 'https://www.canyoncounty.id.gov';
const FEED = `${SITE}/wp-json/wp/v2/media?mime_type=application/pdf&per_page=100&orderby=date&order=desc&_fields=id,date,slug,source_url`;
const USER_AGENT = 'FOREAI-CanyonSync/1.0 (daily, a few requests)';
const SALE_TYPE_LABEL = 'Canyon County Sheriff';

async function get(url, as) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return as === 'buffer' ? Buffer.from(await res.arrayBuffer()) : res.json();
}

/** Newest PDFs on the county site that are sale notices ("...NOSS..." = Notice Of Sheriff's Sale). */
async function listNotices(pages = 2) {
  const out = [];
  for (let page = 1; page <= pages; page++) {
    const items = await get(`${FEED}&page=${page}`);
    out.push(...items.filter((x) => /noss/i.test(x.slug) || /noss/i.test(x.source_url)));
    if (items.length < 100) break;
  }
  return out.map((x) => ({ id: x.id, postedAt: x.date, url: x.source_url, filename: x.source_url.split('/').pop() }));
}

const clean = (s) => s.replace(/\s+/g, ' ').trim();

/** Reads one notice's text. Returns null fields for anything it can't find: nothing is guessed. */
function parseNotice(text) {
  const t = text.replace(/\r/g, '').replace(/-- \d+ of \d+ --/g, '');
  const one = (re) => { const m = re.exec(t); return m ? clean(m[1]) : null; };

  const sheriffCase = one(/Sheriff\s*Case\s*No\.?\s*:?\s*([\w-]+)/i);
  const courtCase = one(/\n\s*Case\s*No\.?\s*:?\s*([\w-]+)/i);
  const dateM = /Date of Sale:\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i.exec(t);
  const timeM = /Time of Sale:\s*(\d{1,2}):(\d{2})\s*([AP])M/i.exec(t);
  let saleDate = null, saleTime = null;
  if (dateM) { const y = dateM[3].length === 2 ? `20${dateM[3]}` : dateM[3]; saleDate = `${y}-${dateM[1].padStart(2, '0')}-${dateM[2].padStart(2, '0')}`; }
  if (timeM) saleTime = `${String((+timeM[1] % 12) + (timeM[3].toUpperCase() === 'P' ? 12 : 0)).padStart(2, '0')}:${timeM[2]}`;

  // "...situated in Canyon County, Idaho:\n719 5th St N, Nampa, ID 83687 and legally described as follows: ..."
  const prop = /situated in\s+(\w+)\s+County,\s+Idaho:\s*([\s\S]*?)\s+and legally described as follows:\s*([\s\S]*?)\s*The sale will be made/i.exec(t);
  let street = null, city = null, zip = null, county = null, legal = null;
  if (prop) {
    county = prop[1];
    legal = clean(prop[3]);
    const a = /^(.*?),\s*([A-Za-z .'-]+?),\s*ID\s*(\d{5})\b/.exec(clean(prop[2]));
    if (a) { street = a[1]; city = a[2]; zip = a[3]; }
  }

  const caseBlock = /in the case of:\s*([\s\S]*?)\s*Plaintiff,\s*v\.\s*([\s\S]*?)\s*Defendants?\./i.exec(t);
  const place = /Place of Sale:\s*([\s\S]*?)\s*NOTICE IS HEREBY GIVEN/i.exec(t);
  const placeAddr = /Office located at\s+([^,]+?(?:\s+[A-Za-z]+,?\s*ID\s*\d{5}))/i.exec(t);
  const court = /out of the\s+([\s\S]*?),?\s+in and for the County of/i.exec(t);

  return {
    sheriffCase,
    courtCase,
    saleDate,
    saleTime,
    street, city, zip, county,
    legalDescription: legal,
    plaintiff: caseBlock ? clean(caseBlock[1]).replace(/,\s*$/, '') : null,
    defendants: caseBlock ? clean(caseBlock[2]).replace(/,\s*(et al\.?)?$/i, '') : null,
    saleLocation: place ? clean(place[1]) + (placeAddr ? ` (${clean(placeAddr[1])})` : '') : null,
    court: court ? clean(court[1]) : null,
    cancelled: /sale (has been|is) (cancel+ed|postponed)/i.test(t),
  };
}

module.exports = { SITE, SALE_TYPE_LABEL, USER_AGENT, get, listNotices, parseNotice };
