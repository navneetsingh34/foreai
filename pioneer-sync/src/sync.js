// Command line:  node src/sync.js [--dry-run]    (what the local Windows task runs)
const fs = require('fs');
const path = require('path');
const { run } = require('./run');

const DRY = process.argv.includes('--dry-run');
const STATE = path.join(__dirname, '..', 'state');

run({ dryRun: DRY })
  .then((summary) => {
    fs.mkdirSync(STATE, { recursive: true });
    fs.writeFileSync(path.join(STATE, DRY ? 'last-dry-run.json' : 'last-run.json'), JSON.stringify({ at: new Date().toISOString(), ...summary }, null, 2));
    if (summary.failed.length) process.exitCode = 2;
  })
  .catch((e) => { console.error('Sync failed:', e.message); process.exit(1); });
