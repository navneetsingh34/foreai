# Deploying pioneer-sync on Render (free)

This folder is also its own git branch (`pioneer-sync`), so it can be deployed alone: the branch root is the app.

**New -> Web Service**, connect the repo, then:

- **Branch:** `pioneer-sync`  ·  **Root directory:** leave empty  ·  **Runtime:** Node  ·  **Instance type:** Free
- **Build command:** `npm install` (it has no dependencies)  ·  **Start command:** `npm start`  ·  **Health check path:** `/health`
- **Environment:**
  - `NODE_VERSION=22`
  - `BACKEND_URL` = the backend's URL (no trailing slash)
  - `IMPORT_TOKEN` = the same value as the backend's `IMPORT_TOKEN`
  - `TRIGGER_TOKEN` = a long random string only the timer knows
- **Daily run (the free plan has no cron):** on a free timer such as cron-job.org create a job
  - URL `https://<this-service>.onrender.com/run`, method **POST**, header `x-trigger-token: <TRIGGER_TOKEN>`
  - schedule daily 02:00, timezone America/Boise, request timeout 60 s or more (the service may be asleep)
- `GET /status` (same header) shows the last run and its log. Add `?dryRun=1` to `/run` to rehearse without writing.
- New sales arrive in the admin panel as drafts. Photos are re-attached on later runs if the backend's disk was wiped.
