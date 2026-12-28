// A small web service so the import can run on a host with no cron (Render's free plan):
// an outside timer (e.g. cron-job.org) calls  POST /run  with the header  x-trigger-token.
require('./env');
const http = require('http');
const { timingSafeEqual } = require('crypto');
const { run } = require('./run');

const PORT = +(process.env.PORT || 8080);
let running = false;
let last = null;
const logLines = [];
const log = (...a) => { const line = a.join(' '); logLines.push(line); if (logLines.length > 200) logLines.shift(); console.log(line); };

function authorized(req) {
  const expected = (process.env.TRIGGER_TOKEN || '').trim();
  if (!expected) return false;
  const got = Buffer.from(String(req.headers['x-trigger-token'] || ''));
  const want = Buffer.from(expected);
  return got.length === want.length && timingSafeEqual(got, want);
}
const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/health') return send(res, 200, { ok: true, running });
  if (!authorized(req)) return send(res, process.env.TRIGGER_TOKEN ? 401 : 404, { error: process.env.TRIGGER_TOKEN ? 'unauthorized' : 'disabled' });

  if (url === '/status' && req.method === 'GET') return send(res, 200, { running, last, log: logLines.slice(-40) });

  if (url === '/run' && req.method === 'POST') {
    if (running) return send(res, 409, { error: 'a sync is already running' });
    running = true;
    logLines.length = 0;
    const startedAt = new Date().toISOString();
    log(`Sync started ${startedAt}`);
    run({ dryRun: new URL(req.url, 'http://x').searchParams.get('dryRun') === '1', log })
      .then((summary) => { last = { startedAt, finishedAt: new Date().toISOString(), ok: !summary.failed.length, created: summary.created.length, updated: summary.updated.length, unchanged: summary.unchanged, gone: summary.gone.length, failed: summary.failed }; })
      .catch((e) => { log(`Sync failed: ${e.message}`); last = { startedAt, finishedAt: new Date().toISOString(), ok: false, error: e.message }; })
      .finally(() => { running = false; });
    return send(res, 202, { started: true });
  }
  send(res, 404, { error: 'not found' });
}).listen(PORT, () => console.log(`pioneer-sync listening on ${PORT}`));
