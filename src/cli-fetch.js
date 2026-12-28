// Prints what the calendar says right now, without touching the database. Handy for a quick look.
const fs = require('fs');
const { fetchCalendarHtml, parseCalendar } = require('./calendar');

(async () => {
  const html = await fetchCalendarHtml();
  const { sales, problems, total } = parseCalendar(html);
  console.log(`${total} entries on the page, ${sales.length} read, ${problems.length} problems`);
  for (const s of sales) console.log(s.file, '|', s.street, '|', s.city, s.zip, '|', s.county, '|', s.saleDate, s.saleTime, '|', s.openingBid ?? s.openingBidRaw, '|', s.result);
  for (const p of problems) console.log('PROBLEM', p.file, p.error);
  fs.mkdirSync(__dirname + '/../state', { recursive: true });
  fs.writeFileSync(__dirname + '/../state/last-calendar.json', JSON.stringify(sales, null, 2));
})().catch((e) => { console.error(e.message); process.exit(1); });
