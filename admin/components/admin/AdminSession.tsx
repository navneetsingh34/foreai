"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { auth, type AdminUser } from "@/lib/api";
import { Logout } from "../ui/Icons";

type Session = { user: AdminUser | null; error: string | null };

const SessionContext = createContext<Session>({ user: null, error: null });

export const useAdminUser = () => useContext(SessionContext).user;
export const useSessionStatus = () => useContext(SessionContext);

/** Survives page changes so the shell never has to re-check the session from scratch. */
let cachedUser: AdminUser | null = null;

/** Checks the backend session; sends signed-out visitors to the login page. Renders children immediately so the shell stays put. */
export function AdminSession({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AdminUser | null>(cachedUser);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    auth
      .me()
      .then((u) => {
        if (cancelled) return;
        cachedUser = u ?? null;
        if (u) {
          setUser(u);
          setError(null);
        } else router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      })
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [router, pathname]);

  return <SessionContext.Provider value={{ user, error }}>{children}</SessionContext.Provider>;
}

export function AdminUserBlock() {
  const user = useAdminUser();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await auth.logout();
    } finally {
      cachedUser = null;
      router.replace("/login");
    }
  }

  const name = user?.name ?? "";
  return (
    <div className="flex items-center gap-3 border-t border-cream/20 px-6 py-5">
      <div className="flex h-9 w-9 items-center justify-center bg-terracotta font-display text-lg">
        {name.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate">{name}</p>
        <p className="truncate text-xs text-cream/50">{user?.email}</p>
      </div>
      <button
        type="button"
        onClick={logout}
        disabled={busy}
        aria-label="Log out"
        className="text-cream/60 hover:text-cream disabled:opacity-40"
      >
        <Logout />
      </button>
    </div>
  );
}

export function AdminGreeting() {
  const user = useAdminUser();
  const hour = new Date().getHours();
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  return <>Good {part}, {user?.name.split(" ")[0]}.</>;
}
