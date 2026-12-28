"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { account, safeNext, type CodeChallenge } from "@/lib/account";
import { ArrowRight } from "../ui/Icons";

/* ---------- shared bits ---------- */

function useAsync() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}

/** Counts down after a resend; the backend allows one resend per minute. */
function useCooldown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  /** Runs the resend; on success (or a "please wait Ns" reply) starts the countdown. */
  async function resend(send: () => Promise<{ retryAfter?: number }>) {
    try {
      const res = await send();
      setLeft(res.retryAfter ?? 60);
    } catch (err) {
      const wait = err instanceof Error ? /wait (\d+)s/.exec(err.message) : null;
      if (wait) setLeft(Number(wait[1]));
      throw err;
    }
  }
  return { left, resend };
}

function ResendButton({ left, busy, onClick }: { left: number; busy: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={busy || left > 0}
      onClick={onClick}
      className="tabular-nums text-terracotta hover:underline disabled:text-muted disabled:no-underline"
    >
      {left > 0 ? `Resend code in ${left}s` : "Resend code"}
    </button>
  );
}

function useFinish() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  return {
    next,
    // The destination page mounts a fresh header, which re-reads the session.
    finish: () => {
      router.replace(next);
      router.refresh();
    },
  };
}

function Alert({ tone = "error", children }: { tone?: "error" | "info"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`border-l-2 pl-3 text-sm ${tone === "error" ? "border-terracotta text-terracotta" : "border-ink"}`}
    >
      {children}
    </p>
  );
}

function TextField({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="label text-[10px] text-muted">{label}</span>
      <input {...input} className={`field ${input.className ?? ""}`} />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

function PasswordField({
  label = "Password",
  hint,
  autoComplete,
  value,
  onChange,
  minLength,
}: {
  label?: string;
  hint?: string;
  autoComplete: string;
  value: string;
  onChange: (v: string) => void;
  minLength?: number;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="block">
      <span className="flex items-center justify-between">
        <span className="label text-[10px] text-muted">{label}</span>
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="label text-[10px] text-muted hover:text-ink"
        >
          {show ? "Hide" : "Show"}
        </button>
      </span>
      <input
        type={show ? "text" : "password"}
        required
        minLength={minLength}
        maxLength={128}
        autoComplete={autoComplete}
        className="field"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

function CodeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <TextField
      label="6-digit code"
      inputMode="numeric"
      autoComplete="one-time-code"
      required
      pattern="\d{6}"
      maxLength={6}
      autoFocus
      placeholder="000000"
      className="text-2xl tracking-[0.5em]"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
    />
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** "Continue with Google" + divider; renders nothing until Google is configured on the backend. */
function GoogleOption({ next }: { next: string }) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    account
      .providers()
      .then((p) => setEnabled(p.google))
      .catch(() => setEnabled(false));
  }, []);
  if (!enabled) return null;
  return (
    <>
      <a href={account.googleUrl(next)} className="btn-line w-full py-3.5">
        <GoogleIcon /> Continue with Google
      </a>
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-ink/20" />
        <span className="label text-[10px] text-muted">or with email</span>
        <span className="h-px flex-1 bg-ink/20" />
      </div>
    </>
  );
}

/** Second step after signup (or signing in unconfirmed): enter the emailed code. */
function VerifyEmailStep({ challenge, onBack, onDone }: { challenge: CodeChallenge; onBack: () => void; onDone: () => void }) {
  const { busy, error, run } = useAsync();
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const cooldown = useCooldown();

  return (
    <form
      className="mt-8 space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await account.verifyEmail(challenge.challenge, code);
          onDone();
        });
      }}
    >
      <p className="text-sm text-muted">
        We&apos;ve emailed a 6-digit code to <span className="text-ink">{challenge.email}</span>. Enter it to confirm
        your email. It expires in 10 minutes.
      </p>
      <CodeInput value={code} onChange={setCode} />
      {notice && <Alert tone="info">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy || code.length !== 6} className="btn-ink w-full py-4 disabled:opacity-60">
        {busy ? "Checking…" : "Confirm email"} <ArrowRight />
      </button>
      <div className="flex justify-between text-xs">
        <ResendButton
          left={cooldown.left}
          busy={busy}
          onClick={() =>
            run(async () => {
              setNotice(null);
              await cooldown.resend(() => account.resendCode(challenge.challenge));
              setCode("");
              setNotice("A new code is on its way. Check spam if you don't see it.");
            })
          }
        />
        <button type="button" onClick={onBack} className="text-muted hover:text-ink">
          Use a different email
        </button>
      </div>
    </form>
  );
}

/* ---------- sign in ---------- */

const switchLinkClass = "text-ink underline decoration-terracotta underline-offset-4 hover:text-terracotta";

const GOOGLE_ERRORS: Record<string, string> = {
  google: "Google sign-in didn't complete. Please try again.",
  google_unavailable: "Google sign-in isn't available right now. Use your email instead.",
  suspended: "Your account is suspended. Please contact support.",
};

/** Sign-in page: reads ?next= and Google's ?error=, then hands over to the shared view. */
export function SignInForm() {
  const params = useSearchParams();
  const { next, finish } = useFinish();
  const code = params.get("error");
  return <SignInView next={next} onDone={finish} initialError={code ? GOOGLE_ERRORS[code] : undefined} />;
}

/** The sign-in form itself, used by the page and by the popup (`onSwitch` swaps to sign-up in place). */
export function SignInView({
  next,
  onDone,
  onSwitch,
  initialError,
}: {
  next: string;
  onDone: () => void;
  onSwitch?: () => void;
  initialError?: string;
}) {
  const { busy, error, setError, run } = useAsync();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState<CodeChallenge | null>(null);

  useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError, setError]);

  if (challenge) return <VerifyEmailStep challenge={challenge} onBack={() => setChallenge(null)} onDone={onDone} />;

  return (
    <div className="mt-8 space-y-6">
      <GoogleOption next={next} />
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const res = await account.login(email, password);
            if ("verificationRequired" in res) setChallenge(res);
            else onDone();
          });
        }}
      >
        <TextField
          label="Email"
          type="email"
          required
          autoComplete="email"
          placeholder="priya@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField autoComplete="current-password" value={password} onChange={setPassword} />
        <div className="-mt-3 text-right">
          <Link
            href={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ""}`}
            className="text-xs text-muted underline-offset-4 hover:text-terracotta hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy} className="btn-ink w-full py-4 disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in"} <ArrowRight />
        </button>
      </form>
      <p className="border-t border-ink/25 pt-5 text-sm text-muted">
        New to FOREAI?{" "}
        {onSwitch ? (
          <button type="button" onClick={onSwitch} className={switchLinkClass}>
            Create an account
          </button>
        ) : (
          <Link href={`/signup${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className={switchLinkClass}>
            Create an account
          </Link>
        )}
      </p>
    </div>
  );
}

/* ---------- sign up ---------- */

/** Sign-up page: reads ?next=, then hands over to the shared view. */
export function SignUpForm() {
  const { next, finish } = useFinish();
  return <SignUpView next={next} onDone={finish} />;
}

/** The sign-up form itself, used by the page and by the popup. */
export function SignUpView({ next, onDone, onSwitch }: { next: string; onDone: () => void; onSwitch?: () => void }) {
  const { busy, error, run } = useAsync();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState<CodeChallenge | null>(null);

  if (challenge) return <VerifyEmailStep challenge={challenge} onBack={() => setChallenge(null)} onDone={onDone} />;

  return (
    <div className="mt-8 space-y-6">
      <GoogleOption next={next} />
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => setChallenge(await account.signup(name, email, password)));
        }}
      >
        <TextField
          label="Full name"
          required
          maxLength={80}
          autoComplete="name"
          placeholder="Priya Sharma"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label="Email"
          type="email"
          required
          autoComplete="email"
          placeholder="priya@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          autoComplete="new-password"
          minLength={8}
          hint="At least 8 characters."
          value={password}
          onChange={setPassword}
        />
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy} className="btn-ink w-full py-4 disabled:opacity-60">
          {busy ? "Creating account…" : "Create account"} <ArrowRight />
        </button>
      </form>
      <p className="border-t border-ink/25 pt-5 text-sm text-muted">
        Already have an account?{" "}
        {onSwitch ? (
          <button type="button" onClick={onSwitch} className={switchLinkClass}>
            Sign in
          </button>
        ) : (
          <Link href={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className={switchLinkClass}>
            Sign in
          </Link>
        )}
      </p>
    </div>
  );
}

/* ---------- forgot password ---------- */

export function ForgotPasswordForm() {
  const params = useSearchParams();
  const { finish } = useFinish();
  const { busy, error, run } = useAsync();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const cooldown = useCooldown();

  if (!challenge) {
    return (
      <form
        className="mt-8 space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => setChallenge((await account.forgotPassword(email)).challenge));
        }}
      >
        <TextField
          label="Email"
          type="email"
          required
          autoComplete="email"
          autoFocus
          placeholder="priya@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy} className="btn-ink w-full py-4 disabled:opacity-60">
          {busy ? "Sending…" : "Email me a code"} <ArrowRight />
        </button>
        <p className="border-t border-ink/25 pt-5 text-sm text-muted">
          Remembered it?{" "}
          <Link href="/login" className="text-ink underline decoration-terracotta underline-offset-4 hover:text-terracotta">
            Back to sign in
          </Link>
        </p>
      </form>
    );
  }

  return (
    <form
      className="mt-8 space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await account.resetPassword(challenge, code, password);
          finish();
        });
      }}
    >
      <p className="text-sm text-muted">
        If an account exists for <span className="text-ink">{email}</span>, we&apos;ve emailed it a 6-digit code.
        Enter it below with your new password.
      </p>
      <CodeInput value={code} onChange={setCode} />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        minLength={8}
        hint="At least 8 characters."
        value={password}
        onChange={setPassword}
      />
      {notice && <Alert tone="info">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy || code.length !== 6} className="btn-ink w-full py-4 disabled:opacity-60">
        {busy ? "Saving…" : "Set new password"} <ArrowRight />
      </button>
      <div className="flex justify-between text-xs">
        <ResendButton
          left={cooldown.left}
          busy={busy}
          onClick={() =>
            run(async () => {
              setNotice(null);
              await cooldown.resend(() => account.resendCode(challenge));
              setCode("");
              setNotice("If the account exists, a new code is on its way.");
            })
          }
        />
        <button
          type="button"
          onClick={() => {
            setChallenge(null);
            setCode("");
          }}
          className="text-muted hover:text-ink"
        >
          Use a different email
        </button>
      </div>
    </form>
  );
}
