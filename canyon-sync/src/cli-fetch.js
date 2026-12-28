// Prints what the sync would read, without touching the database:  node src/cli-fetch.js
const path = require('path');
const { listNotices, parseNotice, get } = require('./notices');
const BACKEND = path.resolve(process.env.BACKEND_DIR || path.join(__dirname, '..', '..', 'backend'));
const { PDFParse } = require('module').createRequire(path.join(BACKEND, 'package.json'))('pdf-parse');

(async () => {
  const notices = await listNotices();
  console.log(`${notices.length} sale notice(s) on the county site`);
  for (const n of notices) {
    const parser = new PDFParse({ data: await get(n.url, 'buffer') });
    const p = parseNotice((await parser.getText()).text);
    console.log(`\n${n.filename}  (posted ${n.postedAt})`);
    console.log(JSON.stringify(p, null, 2));
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
