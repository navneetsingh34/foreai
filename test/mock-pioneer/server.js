// A stand-in for pioneerlts.com/foreclosure-calendar, for testing the sync without touching the real site.
//   node test/mock-pioneer/server.js     then open http://localhost:5055/
//
//   /                          the public calendar (same table layout the sync reads)
//   /manage                    add / change / remove sales with a form, and run the sync
// Edits are saved in sales.json, so they play the part of changes on Pioneer.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execFile } = require('child_process');

const FILE = path.join(__dirname, 'sales.json');
const SYNC_DIR = path.join(__dirname, '..', '..');
const PORT = 5055;
const ORIGIN = `http://localhost:${PORT}`;
const CALENDAR = '/foreclosure-calendar/';

// ---------- pictures: small valid PNGs of a house, so the backend's file-type check accepts them ----------
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
}
const HOUSES = {
  red: { wall: [176, 92, 70], roof: [70, 52, 48] },
  blue: { wall: [92, 124, 168], roof: [52, 58, 74] },
  green: { wall: [118, 152, 104], roof: [64, 72, 58] },
  cream: { wall: [226, 212, 182], roof: [110, 84, 66] },
};
function pixel(x, y, w, h, look) {
  const { wall, roof } = look;
  const t = y / h;
  const ground = h * 0.78;
  if (y > ground) { const g = 100 + (y - ground) * 0.25; return [70, g, 60]; }
  const sx = x / w * 800, sy = y / h * 600;                      // draw in an 800x600 space
  if (sx > 520 && sx < 560 && sy > 170 && sy < 300) return [96, 70, 60]; // chimney
  if (sy >= 300 && sy <= 470 && sx >= 200 && sx <= 600) {        // walls
    if (sx >= 370 && sx <= 430 && sy >= 380) return [88, 60, 40];          // door
    if (sy >= 335 && sy <= 395 && ((sx >= 240 && sx <= 320) || (sx >= 480 && sx <= 560))) return [244, 226, 150]; // windows
    return wall;
  }
  if (sy < 300 && sy >= 190 && sx >= 400 - (sy - 190) * 2.1 && sx <= 400 + (sy - 190) * 2.1) return roof; // roof
  const sky = 135 + t * 90; return [sky - 10, sky + 30, 235];   // sky
}
function housePng(w, h, look) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    for (let x = 0; x < w; x++) { const [r, g, b] = pixel(x, y, w, h, look); raw[row + 1 + x * 3] = r; raw[row + 2 + x * 3] = g; raw[row + 3 + x * 3] = b; }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const noImagePng = () => housePng(400, 300, { wall: [200, 200, 200], roof: [170, 170, 170] });

// ---------- data ----------
const load = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
const save = (d) => fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const fmtDate = (iso) => { const [y, m, d] = iso.split('-'); return `${+d} ${MON[+m - 1]} ${y}`; };
const COUNTIES = { Ada: ['Ada County Courthouse • 200 W Front St • Boise, ID', 'MT'], Canyon: ['Canyon County Courthouse • 1115 Albany St • Caldwell, ID', 'MT'], Bonner: ['Bonner County Courthouse • 215 South 1st Avenue • Sandpoint, ID', 'PT'], Kootenai: ['Kootenai County Courthouse • 324 W Garden Ave • Coeur d\'Alene, ID', 'PT'], Bonneville: ['Bonneville County Courthouse • 605 N Capital Ave • Idaho Falls, ID', 'MT'], Bannock: ['Bannock County Courthouse • 624 E Center St • Pocatello, ID', 'MT'], 'Twin Falls': ['Twin Falls County Courthouse • 425 Shoshone St N • Twin Falls, ID', 'MT'] };
const RESULTS = ['Pending', 'Bankruptcy Hold', 'Postponed', 'Cancelled', 'Reverted to Lender', 'Sold to Third Party'];
const money = (n) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// ---------- the public calendar ----------
const CSS = `
*{box-sizing:border-box}body{margin:0;font-family:Georgia,'Times New Roman',serif;background:#f4f1ea;color:#1d2a35}
header.top{background:#12324a;color:#fff;padding:18px 0}header.top .in,main,footer .in{max-width:1080px;margin:0 auto;padding:0 24px}
header.top .in{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
.logo{font-size:22px;font-weight:bold;letter-spacing:.5px}.logo small{display:block;font-size:11px;font-weight:normal;letter-spacing:2px;text-transform:uppercase;opacity:.7}
nav a{color:#cfe0ec;text-decoration:none;margin-left:22px;font:14px Arial,sans-serif}
.banner{background:#b9422a;color:#fff;font:13px Arial,sans-serif;text-align:center;padding:8px}
.hero{background:linear-gradient(120deg,#1b4a6b,#12324a);color:#fff;padding:44px 0}.hero .in{max-width:1080px;margin:0 auto;padding:0 24px}
.hero h1{margin:0 0 8px;font-size:38px}
main{padding-top:28px;padding-bottom:50px}
.et_pb_row{display:grid;grid-template-columns:1fr 340px;gap:26px;background:#fff;border:1px solid #ddd6c8;border-radius:6px;padding:24px;margin-bottom:22px;box-shadow:0 1px 3px rgba(0,0,0,.05)}
h2{margin:0 0 12px;font-size:24px;color:#12324a}h2 em{font-style:normal}
table.nod-tables{width:100%;border-collapse:collapse;font:14px Arial,sans-serif}
table.nod-tables td{padding:9px 10px;border-bottom:1px solid #ece7dc}table.nod-tables td:first-child{color:#6a7580;width:42%}
table.nod-tables tr:nth-child(even){background:#faf8f3}
p.fine{font:12px Arial,sans-serif;color:#6a7580;line-height:1.5;margin-top:14px}
.et_pb_image_wrap img{width:100%;border-radius:4px;display:block;border:1px solid #ddd6c8}
footer{background:#12324a;color:#9db4c5;font:13px Arial,sans-serif;padding:22px 0}
@media(max-width:800px){.et_pb_row{grid-template-columns:1fr}}`;

function row(k, v) { return `<tr><td>${k}</td><td>${v}</td></tr>`; }

function entry(s) {
  const nod = `Inst. #${esc(s.nodInstrument)}`;
  const photo = s.photo
    ? `<img src="${ORIGIN}/wp-content/uploads/test/${s.photo}" alt="" title="${esc(s.file)}" />`
    : `<img src="${ORIGIN}/wp-content/uploads/2024/12/no-image.jpg" alt="" />`;
  return `<div class="et_pb_row"><div class="et_pb_column et_pb_column_2_3"><div class="et_pb_text_inner"><h2>${esc(s.street)} &#8226; ${esc(s.city)}<em>,</em> ID ${esc(s.zip)}</h2>
<table class="nod-tables"><tbody>
${row('File Number:', esc(s.file))}
${row('County:', esc(s.county))}
${row('Notice of Default:', `Recorded ${esc(s.nodRecorded)} (${nod})`)}
${row('Notice of Default Amount:', esc(s.amount))}
${row('Sale Date:', esc(s.saleDate))}
${row('Sale Time:', esc(s.saleTime))}
${row('Sale Location:', esc(s.location))}
${row('Opening Bid:', esc(s.openingBid))}
${row('Auctions Results:', esc(s.result))}
</tbody></table>
<p class="fine"><strong>&nbsp;*Please make cashier&#8217;s checks payable to Pioneer Lender Trustee Services. Please note that information is subject to change and best efforts are made to ensure accuracy and timeliness on the information contained on this parcel.<br /></strong></p></div></div>
<div class="et_pb_column et_pb_column_1_3"><div class="et_pb_module et_pb_image"><span class="et_pb_image_wrap ">${photo}</span></div></div></div>`;
}

function calendarPage(sales) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Foreclosure Calendar | Pioneer Lender Trustee Services (TEST SITE)</title><style>${CSS}</style></head><body>
<div class="banner">TEST SITE: a local stand-in for pioneerlts.com, used to test the FOREAI sync. Nothing here is real.</div>
<header class="top"><div class="in"><div class="logo">Pioneer Lender Trustee Services<small>Idaho trustee sales</small></div>
<nav><a href="/">Foreclosure Calendar</a><a href="#">Trustee Services</a><a href="#">About</a><a href="/manage">Manage test listings</a></nav></div></header>
<section class="hero"><div class="in"><h1>Foreclosure Calendar&#8230;</h1></div></section>
<main>
${sales.map(entry).join('\n')}
${sales.length ? '' : '<p>No sales scheduled.</p>'}
</main>
<footer><div class="in">Test data for FOREAI. Information is subject to change.</div></footer></body></html>`;
}

// ---------- the control page ----------
const opt = (arr, sel) => arr.map((v) => `<option${v === sel ? ' selected' : ''}>${esc(v)}</option>`).join('');
function managePage(sales, flash = '') {
  const rows = sales.map((s) => `<tr><td><b>${esc(s.file)}</b><br>${esc(s.street)}, ${esc(s.city)}</td><td>${esc(s.county)}</td><td>${esc(s.saleDate)}<br>${esc(s.saleTime)}</td><td>${esc(s.openingBid)}</td>
<td><form method="post" action="/manage/result" style="display:flex;gap:6px"><input type="hidden" name="file" value="${esc(s.file)}"><select name="result">${opt(RESULTS, s.result)}</select><button>Set</button></form></td>
<td><form method="post" action="/manage/remove"><input type="hidden" name="file" value="${esc(s.file)}"><button class="del">Remove</button></form></td></tr>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Manage test listings</title><style>${CSS}
form.add{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;background:#fff;border:1px solid #ddd6c8;padding:20px;border-radius:6px;font:14px Arial,sans-serif}
form.add label{display:flex;flex-direction:column;gap:4px;color:#6a7580;font-size:12px}form.add input,form.add select{padding:8px;border:1px solid #c9c2b2;border-radius:4px;font-size:14px}
button{background:#12324a;color:#fff;border:0;border-radius:4px;padding:9px 16px;cursor:pointer;font:14px Arial,sans-serif}button.del{background:#b9422a}button.run{background:#2c7a4b;font-size:16px;padding:14px 26px}
table.list{width:100%;background:#fff;border:1px solid #ddd6c8;border-collapse:collapse;font:14px Arial,sans-serif}table.list td,table.list th{padding:10px;border-bottom:1px solid #ece7dc;text-align:left;vertical-align:top}
.flash{background:#e3f1e8;border:1px solid #9cc7ab;padding:10px 14px;margin-bottom:16px;font:14px Arial,sans-serif;border-radius:4px}h3{margin:28px 0 10px;color:#12324a}</style></head><body>
<header class="top"><div class="in"><div class="logo">Test calendar control<small>pretend you are Pioneer</small></div><nav><a href="/">View calendar</a></nav></div></header><main>
${flash ? `<div class="flash">${flash}</div>` : ''}
<h3>1. Add a sale to the calendar</h3>
<form class="add" method="post" action="/manage/add">
<label>Street<input name="street" required placeholder="123 Example Street"></label>
<label>City<input name="city" required placeholder="Boise"></label>
<label>ZIP<input name="zip" required placeholder="83702"></label>
<label>County<select name="county">${opt(Object.keys(COUNTIES))}</select></label>
<label>Sale date<input type="date" name="date" required></label>
<label>Sale time<input type="time" name="time" value="10:00" required></label>
<label>Opening bid ($, blank = N/A)<input name="bid" placeholder="350000"></label>
<label>Result<select name="result">${opt(RESULTS)}</select></label>
<label>Photo<select name="photo"><option value="">No photo</option><option>red</option><option>blue</option><option>green</option><option>cream</option></select></label>
<label style="grid-column:span 3;justify-content:flex-end"><span>&nbsp;</span></label><button style="align-self:end">Add to calendar</button></form>
<h3>2. Sales on the calendar now (${sales.length})</h3>
<table class="list"><tr><th>Sale</th><th>County</th><th>Date</th><th>Bid</th><th>Result</th><th></th></tr>${rows || '<tr><td colspan="6">None</td></tr>'}</table>
<h3>3. Send it to FOREAI</h3>
<form method="post" action="/manage/sync"><button class="run">Run the FOREAI sync now</button> <span style="font:13px Arial;color:#6a7580">takes about 30 seconds</span></form>
</main></body></html>`;
}

const syncResultPage = (out, ok) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Sync result</title><style>${CSS}pre{background:#12324a;color:#dbe8f0;padding:18px;border-radius:6px;overflow:auto;font-size:13px}a.b{display:inline-block;margin:6px 10px 0 0;background:#12324a;color:#fff;padding:10px 16px;border-radius:4px;text-decoration:none;font:14px Arial,sans-serif}</style></head><body><main>
<h2>${ok ? 'Sync finished' : 'Sync had a problem'}</h2><pre>${esc(out)}</pre>
<p><a class="b" href="http://localhost:3001/drafts" target="_blank">See the draft in the FOREAI admin</a><a class="b" href="http://localhost:3000" target="_blank">FOREAI website</a><a class="b" href="/manage">Back</a></p></main></body></html>`;

function body(req) {
  return new Promise((resolve) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => resolve(Object.fromEntries(new URLSearchParams(d)))); });
}
const redirect = (res, to) => { res.writeHead(303, { Location: to }); res.end(); };
const html = (res, s) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(s); };

http.createServer(async (req, res) => {
  // Like the real site, STRICT_UA=1 refuses browser-style requests with 406. Off by default so you can open it in a browser.
  if (process.env.STRICT_UA && (req.headers['user-agent'] || '').startsWith('Mozilla')) { res.writeHead(406); return res.end('Not Acceptable'); }
  const url = req.url.split('?')[0];

  if (url === '/' || url === CALENDAR) return html(res, calendarPage(load()));
  if (url === '/manage' && req.method === 'GET') return html(res, managePage(load(), new URLSearchParams(req.url.split('?')[1] || '').get('m') || ''));

  if (url === '/manage/add' && req.method === 'POST') {
    const f = await body(req); const d = load();
    const next = Math.max(910000, ...d.map((s) => +s.file.replace(/\D/g, '') || 0)) + 1;
    const [courthouse, tz] = COUNTIES[f.county] || COUNTIES.Ada;
    const [hh, mm] = f.time.split(':').map(Number);
    const bid = f.bid && /\d/.test(f.bid) ? money(f.bid.replace(/[^\d.]/g, '')) : 'N/A';
    d.push({
      file: `TEST${next}`, street: f.street, city: f.city, zip: f.zip, county: f.county,
      nodRecorded: fmtDate(new Date(Date.now() - 80 * 864e5).toISOString().slice(0, 10)), nodInstrument: String(Math.floor(1e6 + Math.random() * 9e6)), nodPdf: null,
      amount: bid === 'N/A' ? money(250000 + Math.floor(Math.random() * 400000)) : money(Number(f.bid.replace(/[^\d.]/g, '')) * 1.06),
      saleDate: fmtDate(f.date), saleTime: `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'} ${tz}`,
      location: courthouse, openingBid: bid, result: f.result, photo: f.photo ? `${next}-${f.photo}.png` : null,
    });
    save(d); return redirect(res, `/manage?m=${encodeURIComponent(`Added TEST${next}. It is on the calendar now. Next, run the sync.`)}`);
  }
  if (url === '/manage/result' && req.method === 'POST') {
    const f = await body(req); const d = load(); const s = d.find((x) => x.file === f.file);
    if (s) s.result = f.result; save(d); return redirect(res, `/manage?m=${encodeURIComponent(`${f.file} is now "${f.result}".`)}`);
  }
  if (url === '/manage/remove' && req.method === 'POST') {
    const f = await body(req); save(load().filter((x) => x.file !== f.file)); return redirect(res, `/manage?m=${encodeURIComponent(`Removed ${f.file}.`)}`);
  }
  if (url === '/manage/sync' && req.method === 'POST') {
    return execFile(process.execPath, ['src/sync.js'], { cwd: SYNC_DIR, timeout: 170000, env: { ...process.env, PIONEER_URL: `${ORIGIN}${CALENDAR}`, SAVED_ALERTS: 'off' } }, (err, stdout, stderr) => {
      const out = (stdout + stderr).split('\n').filter((l) => !/Not on the calendar any more/.test(l)).join('\n').trim();
      html(res, syncResultPage(out || (err ? err.message : 'No output'), !err));
    });
  }

  const m = /^\/wp-content\/uploads\/test\/(\d+)-(\w+)\.png$/.exec(url);
  if (m) { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(housePng(800, 600, HOUSES[m[2]] || HOUSES.cream)); }
  if (url === '/wp-content/uploads/2024/12/no-image.jpg') { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(noImagePng()); }
  res.writeHead(404); res.end('Not found');
}).listen(PORT, () => console.log(`Mock Pioneer on ${ORIGIN}/  (control page: ${ORIGIN}/manage)`));
