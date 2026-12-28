// Customer accounts on the public site. Separate from staff auth (lib/api.ts `auth`):
// different endpoints and cookies, so a customer session never grants admin access.

import { api, ApiError } from "./api";

export type Account = {
  id: string;
  name: string;
  email: string;
  hasPassword: boolean;
  /** Emails when a property they saved is sold. */
  emailAlerts: boolean;
};

/** Returned when the next step is entering the code we emailed. */
export type CodeChallenge = { challenge: string; email: string };

const json = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

export const account = {
  signup: (name: string, email: string, password: string) =>
    api<CodeChallenge>("/account/signup", json({ name, email, password })),

  login: (email: string, password: string) =>
    api<{ account: Account } | ({ verificationRequired: true } & CodeChallenge)>(
      "/account/login",
      json({ email, password }),
    ),

  verifyEmail: (challenge: string, code: string) =>
    api<{ account: Account }>("/account/verify-email", json({ challenge, code })),

  resendCode: (challenge: string) =>
    api<{ message: string; retryAfter: number }>("/account/resend-code", json({ challenge })),

  forgotPassword: (email: string) => api<{ challenge: string }>("/account/forgot-password", json({ email })),

  resetPassword: (challenge: string, code: string, password: string) =>
    api<{ account: Account }>("/account/reset-password", json({ challenge, code, password })),

  providers: () => api<{ google: boolean }>("/account/providers"),

  /** Full-page redirect to Google; it comes back signed in (or to /login?error=google). */
  googleUrl: (next: string) => `/api/v1/account/google?next=${encodeURIComponent(next)}`,

  /** The signed-in customer, refreshing the session once if needed. Null when signed out. */
  async me(): Promise<Account | null> {
    try {
      return (await api<{ account: Account }>("/account/me")).account;
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401) throw err;
      const refreshed = await fetch("/api/v1/account/refresh", { method: "POST", credentials: "include" });
      if (!refreshed.ok) return null;
      return (await api<{ account: Account }>("/account/me")).account;
    }
  },

  logout: () => api<{ message: string }>("/account/logout", { method: "POST" }),
};

export type MySubscription = {
  id: string;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  recurring: boolean;
  plan: { id: string; name: string; slug: string };
};

export type AiUsage = {
  used: number;
  limit: number | null;
  remaining: number | null;
  tokensUsed: number;
  tokenLimit: number | null;
  tokensRemaining: number | null;
  blockedBy: "messages" | "tokens" | null;
  plan: string | null;
  periodStart: string;
  periodEnd: string;
};

export const assistant = {
  usage: () => api<{ usage: AiUsage }>("/assistant/usage").then((r) => r.usage),
};

export const billing = {
  subscription: () => api<{ subscription: MySubscription | null }>("/billing/subscription").then((r) => r.subscription),
  /** Stripe-hosted checkout page for the plan; the caller redirects the browser to `url`. */
  checkout: (planId: string) => api<{ url: string }>("/billing/checkout", json({ planId })),
  /** Called on return from Stripe so the purchase is recorded even if the webhook is slow or unreachable. */
  confirm: (sessionId: string) =>
    api<{ status: string; subscription: MySubscription | null }>("/billing/confirm", json({ sessionId })),
  /** Stripe-hosted page to update the card, switch plan or cancel. */
  portal: () => api<{ url: string }>("/billing/portal", { method: "POST" }),
};

/** Only same-site paths, so ?next= can't send people to another domain. */
export function safeNext(next: string | null | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
