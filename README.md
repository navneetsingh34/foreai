# FOREAI — Admin

Internal admin panel for FOREAI, deployed separately from the public site (`../frontend`).
Talks to the NestJS API in `../backend`.

## Run

```bash
npm install
npm run dev     # http://localhost:3001  (backend must be running on :4000)
```

## Routes

| Route | Screen |
| --- | --- |
| `/login` | Sign in (real — backend `/auth/login`) |
| `/` | Dashboard (requires session) |
| `/properties/new` | Add property form (UI only for now) |
| `/staff` | Create staff accounts (admin only) |

## How auth works

- The browser only calls this app's origin. `next.config.mjs` rewrites `/api/v1/*` to `BACKEND_URL`,
  so the backend's httpOnly auth cookies are first-party for the admin domain.
- `lib/api.ts` — fetch wrapper: sends cookies, adds the `x-csrf-token` header on POST/PUT/DELETE,
  refreshes the access token once on a 401.
- `components/admin/AdminSession.tsx` — every page under `AdminShell` checks `/auth/me` and
  redirects to `/login?next=…` when signed out; also renders the user block + logout.

- Staff created on `/staff` get their login details by email. Their first sign-in asks for a
  6-digit code emailed to them; after that it's password-only.

Listings, stats and activity are still mock data from `lib/properties.ts`.

## Deploy (e.g. Vercel, separate project)

Set the project root to `admin/` and configure:

- `BACKEND_URL` — public URL of the API, e.g. `https://api.foreai.in`
- `NEXT_PUBLIC_SITE_URL` — public site, e.g. `https://foreai.in`

Because requests are proxied, the backend does not need CORS for this domain and
`COOKIE_SAMESITE=lax` works.
