# pioneer-sync

> **v2 (standalone):** this folder no longer loads the backend. It reads the calendar and sends the sales to the backend's
> `/api/v1/internal/import/pioneer` over HTTPS (shared `IMPORT_TOKEN`), so it can be deployed on its own (`npm start` runs a small
> web service; an outside timer calls `POST /run`). Local use needs the backend running and `pioneer-sync/.env`
> (`BACKEND_URL`, `IMPORT_TOKEN`; see `.env.example`). See `RENDER.md` and `../DEPLOY.md`. Older sections below that mention loading
> `backend/dist` describe v1.


Keeps FOREAI up to date with the **Pioneer Lender Trustee Services foreclosure calendar**
(https://pioneerlts.com/foreclosure-calendar/), a trustee's own list of upcoming Idaho sales.
This folder is separate from the backend on purpose; it only reads the backend's compiled code.

## What a run does
1. Downloads the calendar page (one request, with an honest User-Agent) and reads every entry.
   If the page looks different from what we expect, it stops and changes nothing.
2. **New sale** -> created as an **unpublished draft** (a person reviews and publishes it in the admin panel).
3. **Known sale that changed** (sale date, time, opening bid, amount owing, or the source's status such as
   "Pending" -> "Canceled") -> updated, with each change written to the listing's history.
4. **Sale no longer on the calendar** -> only reported (`gone` in `state/last-run.json`); never removed automatically.
5. Writes a summary to `state/last-run.json`.

Rules, statuses and validation are the admin panel's own, because it calls the backend's `ListingsService`.

## Commands (run from this folder)
- `node src/cli-fetch.js` - show what the calendar says now; touches nothing.
- `npm run sync:dry` - show what a run would change; writes nothing.
- `npm run sync` - do it.

Needs the backend built once (`cd ../backend && npx nest build`) and the database running. It reads `../backend/.env`.
Set `BACKEND_DIR` if the backend lives elsewhere.

## Daily schedule (Windows)
`run-daily.cmd` runs the sync and appends to `state/sync.log`. To run it every morning at 7:00:

    schtasks /Create /SC DAILY /ST 07:00 /TN "FOREAI Pioneer sync" /TR "D:\foreai\pioneer-sync\run-daily.cmd"

On a server, use cron: `0 7 * * * cd /path/pioneer-sync && node src/sync.js >> state/sync.log 2>&1`.
Rebuild the backend (`npx nest build`) after backend changes so the job uses current code.

## Care points
- Pioneer's disclaimer: the calendar is informational and subject to change. Every listing keeps its source link;
  check details before publishing.
- The page lists only Pioneer's own sales (about 20 at a time). Its Notice of Default PDFs and some photos returned 404 earlier,
  so drafts have no documents attached.
- Some sale times on the page look like AM/PM typos (e.g. 22:00); the draft's internal note says so.
- Pioneer has no terms-of-use page. If one appears, or they ask us to stop, stop the scheduled task.
