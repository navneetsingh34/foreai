"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount, useRequireAuth, type OpenAuthOptions } from "./AccountProvider";

/**
 * A normal link for signed-in visitors. Signed-out visitors get the sign-in popup instead, and are
 * taken to the link once they're in. Ctrl/Cmd/middle-click still open the link as usual.
 */
export function GatedLink({
  href,
  reason,
  mode,
  className,
  children,
}: {
  href: string;
  reason?: string;
  mode?: OpenAuthOptions["mode"];
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { me } = useAccount();
  const requireAuth = useRequireAuth();

  return (
    <Link
      href={href}
      className={className}
      onClick={(e) => {
        if (me || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        requireAuth(() => router.push(href), { reason, mode, next: href });
      }}
    >
      {children}
    </Link>
  );
}
