"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { auth } from "@/lib/api";
import { ArrowRight } from "../ui/Icons";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Set when the backend asks a first-time staff member for the emailed code.
  const [otp, setOtp] = useState<{ challenge: string; email: string } | null>(null);
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Seconds until "Resend code" is allowed again (the backend allows one resend per minute).
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function goNext() {
    const next = params.get("next");
    // Only follow same-origin paths.
    router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  function onLogin(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      const res = await auth.login(email, password);
      if (res.otpRequired) {
        setOtp({ challenge: res.challenge, email: res.email });
        setCode("");
      } else {
        goNext();
      }
    });
  }

  function onVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!otp) return;
    run(async () => {
      await auth.verifyOtp(otp.challenge, code);
      goNext();
    });
  }

  function onResend() {
    if (!otp) return;
    run(async () => {
      try {
        const res = await auth.resendOtp(otp.challenge);
        setCooldown(res.retryAfter ?? 60);
      } catch (err) {
        const wait = err instanceof Error ? /wait (\d+)s/.exec(err.message) : null;
        if (wait) setCooldown(Number(wait[1]));
        throw err;
      }
      setCode("");
      setNotice("A new code is on its way.");
    });
  }

  const alerts = (
    <>
      {notice && <p className="border-l-2 border-ink pl-3 text-sm">{notice}</p>}
      {error && (
        <p role="alert" className="border-l-2 border-terracotta pl-3 text-sm text-terracotta">
          {error}
        </p>
      )}
    </>
  );

  if (otp) {
    return (
      <form className="mt-10 space-y-7" onSubmit={onVerify}>
        <p className="text-sm text-muted">
          First sign-in: we&apos;ve emailed a 6-digit code to <span className="text-ink">{otp.email}</span>. You
          only need to do this once.
        </p>
        <label className="block">
          <span className="label text-[10px] text-muted">Verification code</span>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            pattern="\d{6}"
            maxLength={6}
            autoFocus
            className="field tracking-[0.5em]"
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
        </label>
        {alerts}
        <button type="submit" disabled={busy || code.length !== 6} className="btn-ink w-full py-4 disabled:opacity-60">
          {busy ? "Checking…" : "Verify and sign in"} <ArrowRight />
        </button>
        <div className="flex justify-between text-xs">
          <button
            type="button"
            onClick={onResend}
            disabled={busy || cooldown > 0}
            className="tabular-nums text-terracotta hover:underline disabled:text-muted disabled:no-underline"
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
          <button
            type="button"
            onClick={() => {
              setOtp(null);
              setError(null);
              setNotice(null);
            }}
            className="text-muted hover:text-ink"
          >
            Use a different account
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className="mt-10 space-y-7" onSubmit={onLogin}>
      <label className="block">
        <span className="label text-[10px] text-muted">Work email</span>
        <input
          type="email"
          required
          autoComplete="username"
          className="field"
          placeholder="name@foreai.in"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="block">
        <span className="label text-[10px] text-muted">Password</span>
        <input
          type="password"
          required
          autoComplete="current-password"
          className="field"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {alerts}
      <button type="submit" disabled={busy} className="btn-ink w-full py-4 disabled:opacity-60">
        {busy ? "Signing in…" : "Sign in"} <ArrowRight />
      </button>
    </form>
  );
}
