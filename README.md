# FOREAI

```
frontend/  Next.js public site + customer sign-in/sign-up        :3000
admin/     Next.js admin panel (staff), deployed separately       :3001
backend/   NestJS API at /api/v1, Prisma + PostgreSQL            :4000
```

Both Next apps proxy `/api/v1/*` to the backend (`BACKEND_URL`), so auth cookies are
first-party on each app's own domain and no CORS setup is needed.

## Run locally

Requires Node 20+ and a PostgreSQL database (e.g. a free Neon database).

```bash
cd backend
cp .env.example .env     # DATABASE_URL, JWT secrets, ADMIN_EMAIL / ADMIN_PASSWORD, SMTP_*
npm install
npm run db:deploy        # create / update tables
npm run db:seed          # counties, sources + example listings (safe to re-run)
npm run start:dev

cd ../admin
cp .env.example .env.local
npm install
npm run dev              # http://localhost:3001

cd ../frontend
cp .env.example .env.local
npm install
npm run dev              # http://localhost:3000
```

With `SMTP_HOST` empty, emails (welcome, sign-in codes) are printed in the backend console.

## Accounts

| Who | Where | How they sign in |
|---|---|---|
| Admin | admin panel | `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env`; the only one who can manage staff |
| Staff | admin panel | created by the admin on `/staff` as **editor** (add/edit listings) or **reviewer** (also publish, not their own); emailed code on first sign-in only |
| Customers | public site | sign up with email + code (or Google); forgot-password by emailed code |

Staff and customer sessions use separate cookies and separately-derived signing keys,
so neither can be used on the other's API.

## API overview

| Path | Notes |
|---|---|
| `GET /api/v1/auth/csrf-token` | sets `csrfToken` cookie; non-GET requests send it as `x-csrf-token` |
| `/api/v1/auth/*` | staff: `login`, `verify-otp`, `resend-otp`, `refresh`, `me`, `logout` |
| `/api/v1/staff` | admin only: list, create, `:id/resend-invite`, delete |
| `/api/v1/account/*` | customers: `signup`, `login`, `verify-email`, `resend-code`, `forgot-password`, `reset-password`, `refresh`, `me`, `logout`, `providers`, `google` |
| `GET /api/v1/lookups` | counties, sources and form rules (sale-type defaults, status suggestions) |
| `/api/v1/listings` | list (filters, search, badges), create, `:id` get/update, `:id/verify`, `:id/status`, `:id/publish`, `:id/unpublish`, `checklist` |
| `/api/v1/properties` | `match` (duplicate check), `:id` (facts, photos, listing timeline) |
| uploads | `listings/:id/documents` (PDF/JPG/PNG ≤ 25 MB), `properties/:id/photos` (JPG/PNG/WEBP ≤ 10 MB), `documents/:id`, `photos/:id`, `…/file` |
| `/api/v1/sources` | list with listing counts; add/edit is admin only |
| `/api/v1/public/*` | **no sign-in**, read-only for the public site: `listings`, `listings/:id`, `stats`, `photos/:id`, `documents/:id`. Only published Active / On Hold / Under Offer listings; never borrower names, owner of record, internal notes or private documents |
| `GET /api/v1/health` | public |
| `POST /api/v1/ai-search` | **no sign-in**: a sentence -> search filters (DeepSeek) |
| `POST /api/v1/ask`, `POST /api/v1/chat` | signed-in customers, counted against their plan: a question about one property; the assistant chat |

Staff routes require auth unless marked `@Public()`; restrict to the admin with `@Roles('ADMIN')`.

## Uploads

Photos and documents are stored on local disk in `backend/uploads` (`UPLOAD_DIR`); the database keeps only
the file's key. Move to S3-compatible storage (e.g. Cloudflare R2) before deploying. File types are checked
from the file's contents, not its name. Text is pulled out of every PDF in the background (`documents.extracted_text`)
for the per-property AI Q&A; scanned PDFs without a text layer would need OCR.

## AI (inside the backend, `backend/src/ai`)

Needs `DEEPSEEK_API_KEY` in `backend/.env` (see `.env.example`); without it the search box falls back to word matching
and the AI answers are off. The model only turns a sentence into filters or writes an answer from the facts it is given;
the search itself is the normal listings query. `npm run build && npm run test:ai` scores the sentence-to-filters step
against `backend/test/ai-sentences.json` (uses a little DeepSeek credit).

## Listing states and "saved listing sold" emails

A listing is **For sale** (`active`), **On hold**, **Pending** (`under_offer`), **Sold** or **Withdrawn**. Sold listings are not
shown in search, but their page stays open (marked Sold) and they stay on customers' saved lists.
When a listing becomes Sold, every customer who saved it gets **one** email (`SavedAlertsService`, checked every minute, so it
works for changes made in the admin panel, by the Pioneer sync, or directly). Sent emails are recorded in
`saved_listing_notices`; suspended, deleted and unverified accounts are skipped. Email goes out through the `SMTP_*` settings
(without them it is printed to the backend console). `SAVED_ALERTS=off` turns the check off.

**Daily Pioneer import:** see `pioneer-sync/README.md`.

## Acceptance test

`backend/test/acceptance.cjs` checks the spec's acceptance list plus uploads and the public API's privacy rules.
It creates data, so run it against a **throwaway** database — instructions are at the top of the file.
