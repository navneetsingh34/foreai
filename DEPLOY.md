# Deploying FOREAI to Render (free test)

Three web services (API, website, admin) and one Postgres database, all on Render's free plan, described in `render.yaml`.

## 1. Put the code on GitHub
The project is not a git repository yet. In `d:\foreai`:

    git init
    git add .
    git status          # check: no .env files, no node_modules, no uploads in the list
    git commit -m "FOREAI"
    git branch -M main
    git remote add origin https://github.com/<you>/foreai.git
    git push -u origin main

`.gitignore` already excludes every `.env` file (they hold your Gmail and DeepSeek keys). Use a **private** repo.

## 2. Create the Render services
1. Render dashboard -> **New -> Blueprint** -> choose the repo. Render reads `render.yaml`.
2. It asks for the values marked secret. Fill in:
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: the admin panel sign-in. Pick a strong password.
   - `DEEPSEEK_API_KEY`: optional. `SMTP_USER` / `SMTP_PASS`: optional, see "Email" below.
3. Apply. The first build takes several minutes.
4. The URLs are `https://foreai-web.onrender.com`, `https://foreai-admin.onrender.com`, `https://foreai-api.onrender.com`.
   If Render had to rename a service (name taken), update `FRONTEND_URL`, `ADMIN_PANEL_URL` (on foreai-api) and `BACKEND_URL` (on foreai-web and foreai-admin) to the real URLs, then redeploy all three.

## 3. Check it
- `https://foreai-api.onrender.com/api/v1/health` answers.
- The website opens (empty: no listings yet).
- Sign in to the admin with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## 4. The daily Pioneer import (free plan has no cron)
The API has a protected address that starts the import: `POST /api/v1/internal/sync/pioneer` with header `x-sync-token`.
1. In Render, open **foreai-api -> Environment** and copy the value of `SYNC_TOKEN`.
2. On a free timer service such as cron-job.org create a job:
   - URL: `https://foreai-api.onrender.com/api/v1/internal/sync/pioneer`
   - Method: POST, header `x-sync-token: <the token>`
   - Schedule: daily 02:00, timezone America/Boise
   - Timeout: 60 s or more (the API may be asleep and need ~30 s to wake; the import itself runs in the background).
3. Run it once by hand. Answer `202 {"started":true}` means it began; the result is in **foreai-api -> Logs** (`Pioneer sync finished`).
4. New Pioneer sales arrive as drafts in the admin panel (Drafts). An admin publishes them. Nothing goes live by itself.

## What the free plan does to this (test only)
- **Sleep:** web services sleep after ~15 minutes without visits; the next visit waits ~30-60 s.
- **Photos and notice PDFs are lost** on every restart and deploy (the free disk is temporary). The next daily import re-attaches Pioneer's photos to listings that have none, but anything uploaded by hand disappears. Before real use: use S3/R2 storage or a paid disk.
- **Database:** Render's free Postgres is deleted after a limited time. Export anything you want to keep, or upgrade.
- **Email:** with `SMTP_HOST` empty, emails (sign-up codes, "saved property sold") are only printed in the API log, so customers cannot verify new accounts by email in this test. Set `SMTP_HOST` (e.g. smtp.gmail.com), `SMTP_USER`, `SMTP_PASS` to send real mail.
- **Hours:** 750 free instance hours per month are shared by all services.
- Stripe and Google sign-in are off (no keys), which is fine for a test.

## Not deployed
`canyon-sync/` (switched off locally) is in the repo but has no trigger on Render.
