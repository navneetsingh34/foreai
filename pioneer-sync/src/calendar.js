// Fetches the Pioneer Lender Trustee Services foreclosure calendar and turns it into plain objects.
// No dependencies. Everything here is read-only: it never writes to the database.

// PIONEER_URL points the sync at the local test calendar (test/mock-pioneer) instead of the real site.
const URL = process.env.PIONEER_URL || 'https://pioneerlts.com/foreclosure-calendar/';
// Pioneer's server answers a browser-like User-Agent with 406, but accepts an honest one.
const USER_AGENT = 'FOREAI-PioneerSync/1.0 (daily, one request)';

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', bull: '•', hellip: '…', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—' };
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);

const MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
function isoDate(text) {
  const m = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/.exec(text ?? '');
  const month = m && MONTHS[m[2].toUpperCase()];
  if (!month) return null;
  return `${m[3]}-${String(month).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`;
}
function money(text) {
  const x = (text ?? '').replace(/[$,]/g, '').trim();
  return /^\d+(\.\d+)?$/.test(x) ? Number(x) : null;
}

async function fetchCalendarHtml() {
  const res = await fetch(URL, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Pioneer calendar answered ${res.status}`);
  return res.text();
}

/** The page's text, with links to Notice of Default PDFs kept as NODPDF=<url> markers. */
function pageText(html) {
  let s = html.replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<a\b[^>]*?href="([^"]*-NOD[^"]*\.pdf)"[^>]*>/gi, ' NODPDF=$1 ');
  s = s.replace(/<img\b[^>]*?src="([^"]*\/wp-content\/uploads\/[^"]*)"[^>]*>/gi, (m, u) => (/no-image/i.test(u) || /logo|favicon/i.test(u) ? ' ' : ` PHOTO=${u} `));
  return decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

/** Parses the calendar page. Entries that can't be read are returned in `problems`, never guessed. */
function parseCalendar(html) {
  const text = pageText(html);
  const first = text.indexOf('File Number:');
  if (first < 0) throw new Error('No "File Number:" found: the page layout may have changed');
  const start = text.lastIndexOf('Foreclosure Calendar', first);
  const body = text.slice(start < 0 ? 0 : start + 'Foreclosure Calendar'.length);
  const parts = body.split('File Number:');
  const sales = [];
  const problems = [];

  for (let i = 1; i < parts.length; i++) {
    // The previous entry's photo marker sits between its disclaimer and this entry's heading: drop it.
    const head = parts[i - 1].split('contained on this parcel.').pop().replace(/(PHOTO|NODPDF)=\S+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[^A-Za-z0-9]+/, '');
    const block = parts[i].split('*Please')[0];
    const file = block.trim().split(/\s+/)[0];
    const field = (a, z) => {
      const m = new RegExp(`${a}\\s*(.*?)\\s*${z}`).exec(block);
      return m ? m[1].trim() : null;
    };
    try {
      const addr = /^(.*?)\s*(?:•\s*)?([A-Za-z' .]+?)\s*,\s*ID\s*(\d{5})\s*$/.exec(head.replace(/ ,/g, ','));
      const timeText = field('Sale Time:', 'Sale Location:') ?? '';
      const t = /(\d{1,2}):(\d{2})\s*([AP])M\s*([PMC])T/i.exec(timeText);
      if (!t) throw new Error(`unreadable sale time "${timeText}"`);
      const hour = (+t[1] % 12) + (t[3].toUpperCase() === 'P' ? 12 : 0);
      const bidRaw = field('Opening Bid:', 'Auctions Results:');
      const photoRaw = /PHOTO=(\S+)/.exec(parts[i].split('*Please').slice(1).join(' '))?.[1] ?? null;
      // Only trust a photo whose filename carries this sale's own number: the page layout can attach one to the wrong entry.
      const photoUrl = photoRaw && photoRaw.split('/').pop().includes(file.replace(/\D/g, '')) ? photoRaw : null;
      const sale = {
        file,
        street: (addr ? addr[1] : head).replace(/[•,\s]+$/, '').trim(),
        city: addr ? addr[2].trim() : null,
        zip: addr ? addr[3] : null,
        county: field('County:', 'Notice of Default:'),
        nodDate: isoDate(/Recorded\s+(\d+\s+\w+\s+\d{4})/.exec(block)?.[1]),
        nodInstrument: /Inst\.\s*#\s*([\w-]+)/.exec(block)?.[1] ?? null,
        photoUrl,
        nodPdf: /NODPDF=(\S+)/.exec(block)?.[1] ?? null,
        amountOwing: money(field('Notice of Default Amount:', 'Sale Date:')),
        saleDate: isoDate(field('Sale Date:', 'Sale Time:')),
        saleTime: `${String(hour).padStart(2, '0')}:${t[2]}`,
        // "MT" is Mountain (Boise), "PT" is Pacific (north Idaho counties).
        timezone: t[4].toUpperCase() === 'M' ? 'America/Boise' : 'America/Los_Angeles',
        location: (field('Sale Location:', 'Opening Bid:') ?? '').trim(),
        openingBid: money(bidRaw),
        openingBidRaw: bidRaw,
        result: (block.split('Auctions Results:')[1] ?? '').trim(),
      };
      for (const k of ['file', 'street', 'city', 'zip', 'county', 'saleDate', 'nodDate']) if (!sale[k]) throw new Error(`missing ${k}`);
      sales.push(sale);
    } catch (err) {
      problems.push({ file, header: head, error: err.message });
    }
  }
  return { sales, problems, total: parts.length - 1 };
}

module.exports = { URL, fetchCalendarHtml, parseCalendar };
