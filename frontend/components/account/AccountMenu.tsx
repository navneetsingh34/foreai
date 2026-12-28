"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { account } from "@/lib/account";
import { Logout } from "../ui/Icons";
import { useAccount } from "./AccountProvider";

/** Header slot: "Sign in" when signed out, the customer's name + menu when signed in. */
export function AccountMenu() {
  const router = useRouter();
  const { me, setMe, openAuth } = useAccount();

  // Reserve the space while checking, so the header doesn't jump.
  if (me === undefined) return <span className="hidden w-16 sm:block" aria-hidden />;

  if (!me) {
    return (
      <button
        type="button"
        onClick={() => openAuth()}
        className="-my-2 whitespace-nowrap py-2 text-[14px] font-medium underline-offset-[6px] hover:text-terracotta hover:underline"
      >
        Sign in
      </button>
    );
  }

  async function signOut() {
    try {
      await account.logout();
    } finally {
      setMe(null);
      router.refresh();
    }
  }

  return (
    // On phones the panel hangs from the header (not the avatar) so it can't run off the left edge.
    <details className="group md:relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
        <span className="flex h-9 w-9 items-center justify-center bg-terracotta font-display text-lg text-cream">
          {me.name.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-[120px] truncate text-[14px] font-medium lg:inline">{me.name.split(" ")[0]}</span>
      </summary>
      <div className="absolute right-4 top-full z-40 w-[min(16rem,calc(100vw-2rem))] border border-ink bg-cream md:right-0 md:top-12 md:w-64">
        <div className="border-b border-ink/15 px-4 py-3">
          <p className="truncate font-display text-lg">{me.name}</p>
          <p className="truncate text-xs text-muted">{me.email}</p>
        </div>
        {[
          { label: "My profile", href: "/profile" },
          { label: "Saved listings", href: "/profile#saved" },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}
            className="block border-b border-ink/15 px-4 py-3 text-sm hover:bg-paper hover:text-terracotta"
          >
            {item.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm hover:bg-paper hover:text-terracotta"
        >
          <Logout /> Sign out
        </button>
      </div>
    </details>
  );
}
