# Deploying backend on Render (free)

This folder is also its own git branch (`backend`), so it can be deployed alone: the branch root is the app.

**New -> Web Service**, connect the repo, then:

- **Branch:** `backend`  ·  **Root directory:** leave empty  ·  **Runtime:** Node  ·  **Instance type:** Free
- **Build command:** `npm ci --include=dev && npm run build`
- **Start command:** `npx prisma migrate deploy && node dist/seed/seed.js --no-examples && node dist/main`
- **Health check path:** `/api/v1/health`
- **Database:** create a Render Postgres (free) first and paste its *Internal Database URL* into `DATABASE_URL`.
- **Environment:**
  - `NODE_VERSION=22`, `NODE_ENV=production`, `COOKIE_SAMESITE=lax`
  - `DATABASE_URL`
  - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (two different long random strings)
  - `FRONTEND_URL` = the website's URL, `ADMIN_PANEL_URL` = the admin panel's URL (no trailing slash)
  - `ADMIN_EMAIL`, `ADMIN_PASSWORD` (strong, not the example one), `ADMIN_NAME`
  - `IMPORT_TOKEN` = a long random string; the same value goes into the pioneer-sync service
  - `UPLOAD_DIR=/tmp/uploads` (the free plan wipes it on every restart: photos are lost)
  - `SMTP_HOST` empty = emails only appear in the log; fill `SMTP_*` to send real mail. `DEEPSEEK_API_KEY` optional.
- Check: `https://<this-service>.onrender.com/api/v1/health`
