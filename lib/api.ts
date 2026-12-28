// Browser-side client for the NestJS API (proxied at /api/v1 by next.config.mjs).
// Session cookies are httpOnly; state-changing requests need the double-submit CSRF token.
// Customer account calls are in lib/account.ts.

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const BASE = "/api/v1";
const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

let csrfToken: string | null = null;

async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  const res = await fetch(`${BASE}/auth/csrf-token`, { credentials: "include" });
  if (!res.ok) throw new ApiError(res.status, "Could not reach the server");
  csrfToken = ((await res.json()) as { csrfToken: string }).csrfToken;
  return csrfToken;
}

async function send(path: string, init: RequestInit): Promise<Response> {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (!SAFE_METHODS.includes(method)) headers.set("x-csrf-token", await getCsrfToken());
  return fetch(`${BASE}${path}`, { ...init, method, headers, credentials: "include" });
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = await res.json();
    const msg = body?.message;
    if (Array.isArray(msg)) return msg.join(", ");
    if (typeof msg === "string") return msg;
  } catch {}
  return res.status >= 500 ? "Server error — is the backend running?" : `Request failed (${res.status})`;
}

/** Calls the API; on a 401 it refreshes the customer session once and retries. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await send(path, init);

  if (res.status === 403 && csrfToken) {
    // CSRF cookie may have expired or been cleared (e.g. by logout) — fetch a fresh one.
    csrfToken = null;
    res = await send(path, init);
  }

  // Customer sessions refresh once on a 401 (account.me() handles its own refresh).
  if (res.status === 401 && !path.startsWith("/account/")) {
    const refreshed = await fetch(`${BASE}/account/refresh`, { method: "POST", credentials: "include" });
    if (refreshed.ok) res = await send(path, init);
  }

  if (!res.ok) throw new ApiError(res.status, await errorMessage(res));
  return (await res.json()) as T;
}
