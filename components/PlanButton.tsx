"use client";

import { useEffect, useState } from "react";
import { billing, type MySubscription } from "@/lib/account";
import { ApiError } from "@/lib/api";
import { useAccount, useRequireAuth } from "./account/AccountProvider";
import { ArrowRight } from "./ui/Icons";

/**
 * Plan call-to-action. Signed-out visitors get the create-account popup first, then go straight on to
 * Stripe's hosted checkout. Someone who already has a plan manages it in Stripe's billing portal instead.
 */
export function PlanButton({
  planId,
  planName,
  label,
  featured,
}: {
  planId: string;
  planName: string;
  label: string;
  featured: boolean;
}) {
  const { me } = useAccount();
  const requireAuth = useRequireAuth();
  const [owned, setOwned] = useState<MySubscription | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Once we know who is signed in, find out whether they already have a plan.
  useEffect(() => {
    if (!me) {
      setOwned(null);
      return;
    }
    let cancelled = false;
    billing
      .subscription()
      .then((s) => !cancelled && setOwned(s))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [me]);

  async function go(start: () => Promise<{ url: string }>) {
    setBusy(true);
    setError(null);
    try {
      window.location.href = (await start()).url;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start checkout. Please try again.");
      setBusy(false);
    }
  }

  const isCurrent = owned?.plan.id === planId;
  const subtle = featured ? "text-cream/80" : "text-muted";

  return (
    <div className="mt-10">
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          owned
            ? go(billing.portal)
            : requireAuth(() => go(() => billing.checkout(planId)), {
                mode: "signup",
                reason: `Create a free account to continue with the ${planName} plan.`,
                next: "/pricing",
              })
        }
        className={`w-full disabled:opacity-60 ${featured ? "btn-accent" : "btn-ink"}`}
      >
        {busy ? "Opening Stripe…" : owned ? (isCurrent ? "Manage billing" : "Switch in billing") : label} <ArrowRight />
      </button>
      {isCurrent && (
        <p role="status" className={`mt-4 border-l-2 border-terracotta pl-3 text-sm ${subtle}`}>
          This is your current plan
          {owned.currentPeriodEnd &&
            ` — ${owned.cancelAtPeriodEnd ? "ends" : owned.recurring ? "renews" : "active until"} ${new Date(
              owned.currentPeriodEnd,
            ).toLocaleDateString("en-US", { dateStyle: "medium" })}`}
          .
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 border-l-2 border-terracotta pl-3 text-sm text-terracotta">
          {error}
        </p>
      )}
    </div>
  );
}
