# Deploying FOREAI to Render (free test)

Four separate Render services, each from **its own git branch** (the branch root is that app's folder):

| Service | Branch | Type | What it is |
|---|---|---|---|
| API | `backend` | Web Service + Postgres | NestJS + Prisma |
| Website | `frontend` | Web Service | Next.js public site |
| Admin | `admin` | Web Service | Next.js staff panel |
| Pioneer import | `pioneer-sync` | Web Service | reads the Pioneer calendar, sends it to the API |

`main` holds everything together (and `render.yaml`, a one-click Blueprint of all four). The four branches are generated from `main`:
`sh tools/split-branches.sh push` rebuilds and pushes them. Run it after every change on `main`; never edit the branches by hand.
Each folder has a `RENDER.md` with the exact service settings (build/start commands, environment variables).

## Order
1. **Postgres:** Render -> New -> PostgreSQL (free). Keep its *Internal Database URL*.
2. **API** (`backend/RENDER.md`). Note its URL, e.g. `https://foreai-api.onrender.com`. Check `/api/v1/health`.
3. **Website** and **Admin** (`frontend/RENDER.md`, `admin/RENDER.md`): set `BACKEND_URL` to the API's URL *before* the first build. Then put their URLs into the API's `FRONTEND_URL` and `ADMIN_PANEL_URL` and redeploy the API.
4. **Pioneer import** (`pioneer-sync/RENDER.md`): `BACKEND_URL`, the same `IMPORT_TOKEN` as the API, and a `TRIGGER_TOKEN`. Then create the 02:00 timer on cron-job.org (the free plan has no cron).
5. Run the timer once by hand: `POST /run` answers `202`; `GET /status` shows the result. The 20 listings arrive as **drafts** in the admin panel (Drafts); an admin publishes them.

## How the import works
`pioneer-sync` never touches the database. It reads the Pioneer page, sends the parsed sales to `POST /api/v1/internal/import/pioneer` on the API (header `x-import-token`), and uploads missing photos to `.../photo/:file`. The API applies them with the same rules as the admin panel: new sale = unpublished draft, changed date/bid/status = update + history, vanished sale = only reported. Staff sign-in needs an emailed code, so the import uses its own token instead.

## What the free plan does to this (test only)
- **Sleep:** services sleep after ~15 minutes without visits; the first visit waits ~30-60 s. The import wakes the API itself and waits for it.
- **Photos and notice PDFs are lost** on every API restart or deploy (the free disk is temporary). The daily import re-attaches Pioneer's photos; anything uploaded by hand disappears. Before real use: S3/R2 storage or a paid disk.
- **Database:** Render deletes the free Postgres after a limited time. Export what you want to keep, or upgrade.
- **Email:** with `SMTP_HOST` empty, emails (sign-up codes, "saved property sold") only appear in the API log, so customers cannot verify new accounts by email. Set `SMTP_*` to send real mail.
- **Hours:** 750 free instance hours per month are shared by all services.
- Stripe and Google sign-in are off (no keys): fine for a test.

## Putting the code on GitHub
Use a **private** repo. The `.gitignore` already keeps every `.env` file (Gmail and DeepSeek keys) out of git.

## Not deployed
`canyon-sync/` (switched off locally) is in the repo but has no service on Render.
