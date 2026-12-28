// Browser-side client for the NestJS API (proxied at /api/v1 by next.config.mjs).
// Auth lives in httpOnly cookies; state-changing requests need the double-submit CSRF token.

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "EMPLOYEE";
  /** Listing permissions: editors create/edit; reviewers and the admin can also publish. */
  staffRole: "admin" | "editor" | "reviewer";
};

export class ApiError extends Error {
  /** Extra fields the API sent with the error (e.g. `code`, `matches`, `missing`). */
  constructor(public status: number, message: string, public data: Record<string, unknown> = {}) {
    super(message);
  }
}

import { toast } from "./toast";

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
  // FormData (file uploads) sets its own multipart Content-Type.
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (!SAFE_METHODS.includes(method)) headers.set("x-csrf-token", await getCsrfToken());
  return fetch(`${BASE}${path}`, { ...init, method, headers, credentials: "include" });
}

async function toError(res: Response): Promise<ApiError> {
  let body: Record<string, unknown> = {};
  try {
    body = await res.json();
  } catch {}
  const msg = body.message;
  const message = Array.isArray(msg)
    ? msg.join(", ")
    : typeof msg === "string"
      ? msg
      : res.status >= 500
        ? "Server error — is the backend running?"
        : `Request failed (${res.status})`;
  return new ApiError(res.status, message, body);
}

/** Calls the API; on a 401 it refreshes the access token once and retries. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isWrite = !SAFE_METHODS.includes((init.method || "GET").toUpperCase());
  const result = await request<T>(path, init);
  // Auth calls (sign-in, OTP, logout) have their own feedback.
  if (isWrite && !path.startsWith("/auth/")) toast("Changes saved");
  return result;
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let res = await send(path, init);

  if (res.status === 403 && csrfToken) {
    // CSRF cookie may have expired or been cleared (e.g. by logout) — fetch a fresh one.
    csrfToken = null;
    res = await send(path, init);
  }

  if (res.status === 401 && !path.startsWith("/auth/")) {
    const refreshed = await fetch(`${BASE}/auth/refresh`, { method: "POST", credentials: "include" });
    if (refreshed.ok) res = await send(path, init);
  }

  if (!res.ok) throw await toError(res);
  return (await res.json()) as T;
}

type LoginResponse =
  | { user: AdminUser; otpRequired?: false }
  | { otpRequired: true; challenge: string; email: string };

export type Staff = {
  id: string;
  name: string;
  email: string;
  role: "editor" | "reviewer";
  verified: boolean;
  createdAt: string;
};

export const auth = {
  /** Staff signing in for the first time get `otpRequired` and must call verifyOtp with the emailed code. */
  login: (email: string, password: string) =>
    api<LoginResponse>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),

  verifyOtp: (challenge: string, code: string) =>
    api<{ user: AdminUser }>("/auth/verify-otp", { method: "POST", body: JSON.stringify({ challenge, code }) }),

  resendOtp: (challenge: string) =>
    api<{ message: string; retryAfter: number }>("/auth/resend-otp", { method: "POST", body: JSON.stringify({ challenge }) }),

  /** Current admin, refreshing the access token if needed. Null when signed out. */
  async me(): Promise<AdminUser | null> {
    try {
      return (await api<{ user: AdminUser }>("/auth/me")).user;
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401) throw err;
      const refreshed = await fetch(`${BASE}/auth/refresh`, { method: "POST", credentials: "include" });
      if (!refreshed.ok) return null;
      return (await api<{ user: AdminUser }>("/auth/me")).user;
    }
  },

  async logout() {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      csrfToken = null;
    }
  },
};

export const staffApi = {
  list: () => api<{ staff: Staff[] }>("/staff").then((r) => r.staff),

  create: (input: { name: string; email: string; password?: string; role?: Staff["role"] }) =>
    api<{ staff: Staff; emailSent: boolean }>("/staff", { method: "POST", body: JSON.stringify(input) }),

  /** Emails fresh login details to someone who hasn't signed in yet (replaces their password). */
  resendInvite: (id: string) =>
    api<{ message: string }>(`/staff/${encodeURIComponent(id)}/resend-invite`, { method: "POST" }),

  setRole: (id: string, role: Staff["role"]) =>
    api<{ staff: Staff }>(`/staff/${encodeURIComponent(id)}/role`, { method: "PATCH", body: JSON.stringify({ role }) }),

  /** Deletes the account (they're signed out on their next request) and emails them a notice. */
  remove: (id: string) =>
    api<{ emailSent: boolean }>(`/staff/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

export type PlanInterval = "month" | "quarter" | "year" | "one_time";
export type PlanStatus = "draft" | "active" | "archived";

export type Plan = {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  /** Minor units (cents). */
  priceAmount: number;
  currency: string;
  interval: PlanInterval;
  trialDays: number;
  /** AI assistant messages per billing period; null = unlimited. */
  aiMessagesPerMonth: number | null;
  /** AI tokens (input + output) per billing period; null = unlimited. */
  aiTokensPerMonth: number | null;
  features: string[];
  badge: string | null;
  ctaLabel: string | null;
  status: PlanStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type PlanInput = Partial<Omit<Plan, "id" | "createdAt" | "updatedAt">> & Pick<Plan, "name" | "priceAmount">;

export const plansApi = {
  list: () => api<{ plans: Plan[] }>("/plans").then((r) => r.plans),

  create: (input: PlanInput) =>
    api<{ plan: Plan }>("/plans", { method: "POST", body: JSON.stringify(input) }).then((r) => r.plan),

  update: (id: string, input: Partial<PlanInput>) =>
    api<{ plan: Plan }>(`/plans/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) }).then((r) => r.plan),

  remove: (id: string) => api<{ deleted: true }>(`/plans/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

export type UserStatus = "active" | "unverified" | "suspended";

export type Customer = {
  id: string;
  name: string;
  email: string;
  verified: boolean;
  status: UserStatus;
  hasPassword: boolean;
  hasGoogle: boolean;
  lastLoginAt: string | null;
  suspendedAt: string | null;
  suspendedReason: string | null;
  suspendedBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerEvent = { id: string; action: string; by: string; detail: string | null; createdAt: string };

export type CustomerSubscription = {
  id: string;
  status: string;
  planName: string;
  priceAmount: number;
  currency: string;
  interval: "month" | "quarter" | "year" | "one_time";
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  recurring: boolean;
  createdAt: string;
};

export type CustomerAiUsage = {
  used: number;
  limit: number | null;
  remaining: number | null;
  tokensUsed: number;
  tokenLimit: number | null;
  plan: string | null;
  periodStart: string;
  periodEnd: string;
};

export type CustomerList = {
  users: Customer[];
  total: number;
  page: number;
  pageSize: number;
  counts: { total: number; active: number; unverified: number; suspended: number };
};

export type CustomerQuery = { q?: string; status?: UserStatus; sort?: "newest" | "name" | "last_login"; page?: number };

const customerPath = (id: string) => `/users/${encodeURIComponent(id)}`;

export const usersApi = {
  list: (query: CustomerQuery = {}) => {
    const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v) as [string, string][]);
    return api<CustomerList>(`/users?${qs}`);
  },

  get: (id: string) => api<{ user: Customer; history: CustomerEvent[]; subscriptions: CustomerSubscription[]; aiUsage: CustomerAiUsage }>(customerPath(id)),

  update: (id: string, input: { name?: string; email?: string }) =>
    api<{ user: Customer; emailChanged: boolean }>(customerPath(id), { method: "PATCH", body: JSON.stringify(input) }),

  suspend: (id: string, input: { reason: string; notify?: boolean }) =>
    api<{ user: Customer; emailSent: boolean | null }>(`${customerPath(id)}/suspend`, { method: "POST", body: JSON.stringify(input) }),

  reactivate: (id: string) => api<{ user: Customer; emailSent: boolean }>(`${customerPath(id)}/reactivate`, { method: "POST" }),

  verifyEmail: (id: string) => api<{ user: Customer }>(`${customerPath(id)}/verify-email`, { method: "POST" }),

  sendReset: (id: string) => api<{ emailSent: boolean }>(`${customerPath(id)}/send-reset`, { method: "POST" }),

  remove: (id: string) => api<{ deleted: true }>(customerPath(id), { method: "DELETE" }),
};

export type FreeAllowance = { messages: number | null; tokens: number | null };

export type UsageOverview = {
  free: FreeAllowance;
  month: { messages: number; tokens: number; activeUsers: number; since: string };
  allTime: { messages: number; tokens: number };
  topUsers: { userId: string; name: string; email: string; messages: number; tokens: number }[];
  recent: { id: string; name: string; email: string; plan: string | null; tokens: number; createdAt: string }[];
};

export const usageApi = {
  overview: () => api<UsageOverview>("/usage/overview"),
  setFree: (free: FreeAllowance) =>
    api<{ free: FreeAllowance }>("/usage/free", { method: "PUT", body: JSON.stringify(free) }).then((r) => r.free),
};
