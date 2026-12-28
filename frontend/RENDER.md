# Deploying frontend on Render (free)

This folder is also its own git branch (`frontend`), so it can be deployed alone: the branch root is the app.

**New -> Web Service**, connect the repo, then:

- **Branch:** `frontend`  ·  **Root directory:** leave empty  ·  **Runtime:** Node  ·  **Instance type:** Free
- **Build command:** `npm ci --include=dev && npm run build`
- **Start command:** `npm start`
- **Environment:** `NODE_VERSION=22`, `BACKEND_URL` = the backend's URL (no trailing slash). Set it *before* the first build: it is baked into the build.
- The backend's `FRONTEND_URL` must be this service's URL.
