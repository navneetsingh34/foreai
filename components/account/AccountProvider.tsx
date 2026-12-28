"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { account, type Account } from "@/lib/account";
import { SignInView, SignUpView } from "./AuthForms";

type Mode = "login" | "signup";

export type OpenAuthOptions = {
  /** Which tab to show first. Defaults to sign in. */
  mode?: Mode;
  /** Why we're asking, shown under the heading (e.g. "Sign in to talk to the AI assistant."). */
  reason?: string;
  /** Where Google sign-in should land afterwards. Defaults to the current page. */
  next?: string;
  /** Runs once the visitor is signed in, after the popup closes. */
  onSuccess?: () => void;
  /** Runs if the visitor closes the popup without signing in. */
  onDismiss?: () => void;
};

type AccountContext = {
  /** `undefined` while the session is being checked, `null` when signed out. */
  me: Account | null | undefined;
  setMe: (a: Account | null) => void;
  openAuth: (options?: OpenAuthOptions) => void;
};

const Ctx = createContext<AccountContext | null>(null);

export function useAccount() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAccount must be used inside <AccountProvider>");
  return ctx;
}

/**
 * Runs `action` straight away when signed in; otherwise opens the sign-in popup and runs it
 * as soon as the visitor has signed in.
 */
export function useRequireAuth() {
  const { me, openAuth } = useAccount();
  return useCallback(
    async (action: () => void, options?: Omit<OpenAuthOptions, "onSuccess">) => {
      const current = me === undefined ? await account.me().catch(() => null) : me;
      if (current) action();
      else openAuth({ ...options, onSuccess: action });
    },
    [me, openAuth],
  );
}

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Account | null | undefined>(undefined);
  const [options, setOptions] = useState<OpenAuthOptions | null>(null);
  const [mode, setMode] = useState<Mode>("login");

  useEffect(() => {
    let cancelled = false;
    account
      .me()
      .then((a) => !cancelled && setMe(a))
      .catch(() => !cancelled && setMe(null));
    return () => {
      cancelled = true;
    };
  }, []);

  const openAuth = useCallback((opts: OpenAuthOptions = {}) => {
    setMode(opts.mode ?? "login");
    setOptions({ ...opts, next: opts.next ?? `${window.location.pathname}${window.location.search}` });
  }, []);

  const value = useMemo(() => ({ me, setMe, openAuth }), [me, openAuth]);

  async function onDone() {
    const signedIn = await account.me().catch(() => null);
    setMe(signedIn);
    const done = options?.onSuccess;
    setOptions(null);
    router.refresh();
    done?.();
  }

  function dismiss() {
    const cb = options?.onDismiss;
    setOptions(null);
    cb?.();
  }

  return (
    <Ctx.Provider value={value}>
      {children}
      <AuthDialog open={options !== null} mode={mode} setMode={setMode} options={options} onDone={onDone} onClose={dismiss} />
    </Ctx.Provider>
  );
}

/** Themed popup on <dialog>: Esc or the backdrop closes it and focus stays inside. */
function AuthDialog({
  open,
  mode,
  setMode,
  options,
  onDone,
  onClose,
}: {
  open: boolean;
  mode: Mode;
  setMode: (m: Mode) => void;
  options: OpenAuthOptions | null;
  onDone: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const next = options?.next ?? "/";
  const tabs: { key: Mode; label: string }[] = [
    { key: "login", label: "Sign in" },
    { key: "signup", label: "Create account" },
  ];

  return (
    <dialog
      ref={ref}
      aria-label="Sign in or create an account"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto max-h-[92dvh] w-[calc(100%-32px)] max-w-md overflow-y-auto border border-ink bg-cream p-0 text-ink backdrop:bg-ink/60"
    >
      {open && (
        <div className="relative px-6 pb-7 pt-6 md:px-9 md:pb-9">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center text-muted hover:text-ink"
          >
            ✕
          </button>

          <Link href="/" onClick={onClose} className="font-display text-2xl font-semibold tracking-[-0.04em]">
            FORE<span className="italic text-terracotta">AI</span>
          </Link>

          <div role="tablist" className="mt-6 grid grid-cols-2 border-b border-ink/25">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={mode === t.key}
                onClick={() => setMode(t.key)}
                className={`-mb-px border-b-2 py-3 text-[15px] ${
                  mode === t.key ? "border-terracotta text-ink" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <p className="label mt-7 text-terracotta">{mode === "login" ? "Sign in" : "New account"}</p>
          <h2 className="display mt-1 text-4xl leading-[1]">{mode === "login" ? "Welcome back." : "Join FOREAI."}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {options?.reason ??
              (mode === "login"
                ? "Pick up where you left off: saved searches, auction dates and your conversations."
                : "Free to join. Track auctions and bank-owned homes across Idaho.")}
          </p>

          {mode === "login" ? (
            <SignInView key="login" next={next} onDone={onDone} onSwitch={() => setMode("signup")} />
          ) : (
            <SignUpView key="signup" next={next} onDone={onDone} onSwitch={() => setMode("login")} />
          )}
        </div>
      )}
    </dialog>
  );
}
