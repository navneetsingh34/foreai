# Deploying admin on Render (free)

This folder is also its own git branch (`admin`), so it can be deployed alone: the branch root is the app.

**New -> Web Service**, connect the repo, then:

- **Branch:** `admin`  ·  **Root directory:** leave empty  ·  **Runtime:** Node  ·  **Instance type:** Free
- **Build command:** `npm ci --include=dev && npm run build`
- **Start command:** `npx next start -p $PORT`
- **Environment:** `NODE_VERSION=22`, `BACKEND_URL` = the backend's URL (no trailing slash). Set it *before* the first build.
- The backend's `ADMIN_PANEL_URL` must be this service's URL. Sign in with the backend's `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
