"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { billing, type MySubscription } from "@/lib/account";
import { ApiError } from "@/lib/api";
import { useAccount } from "./account/AccountProvider";
import { ArrowRight } from "./ui/Icons";

type State =
  | { step: "checking" }
  | { step: "done"; subscription: MySubscription | null }
  | { step: "unpaid" }
  | { step: "error"; message: string };

/** Landing page after Stripe checkout: records the purchase and says what the customer now has. */
export function BillingSuccess({ sessionId }: { sessionId: string | null }) {
  const { me } = useAccount();
  const [state, setState] = useState<State>({ step: "checking" });
  const [portalError, setPortalError] = useState<string | null>(null);

  useEffect(() => {
    if (me === undefined) return; // still finding out who is signed in
    if (!sessionId) return setState({ step: "error", message: "This page needs a checkout reference." });
    if (!me) return setState({ step: "error", message: "Please sign in to see your purchase." });

    let cancelled = false;
    billing
      .confirm(sessionId)
      .then((r) => !cancelled && setState(r.status === "complete" ? { step: "done", subscription: r.subscription } : { step: "unpaid" }))
      .catch((err) => !cancelled && setState({ step: "error", message: err instanceof ApiError ? err.message : "Could not confirm your payment." }));
    return () => {
      cancelled = true;
    };
  }, [me, sessionId]);

  async function openPortal() {
    setPortalError(null);
    try {
      window.location.href = (await billing.portal()).url;
    } catch (err) {
      setPortalError(err instanceof ApiError ? err.message : "Could not open billing.");
    }
  }

  if (state.step === "checking") return <p className="text-muted">Confirming your payment…</p>;

  if (state.step === "error" || state.step === "unpaid") {
    return (
      <div>
        <h1 className="display text-4xl md:text-6xl">We couldn&rsquo;t confirm that payment.</h1>
        <p className="mt-5 max-w-xl text-muted">
          {state.step === "error" ? state.message : "Checkout wasn't completed, so you haven't been charged."}
        </p>
        <Link href="/pricing" className="btn-ink mt-8 inline-flex">
          Back to pricing <ArrowRight />
        </Link>
      </div>
    );
  }

  const sub = state.subscription;
  return (
    <div>
      <p className="label flex items-center gap-3">
        <span className="h-px w-10 bg-terracotta" />
        Receipt
      </p>
      <h1 className="display mt-6 max-w-3xl text-5xl leading-[0.95] md:text-7xl">
        You&rsquo;re on the <em className="text-terracotta">{sub?.plan.name ?? "new"}</em> plan.
      </h1>
      <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-muted">
        {sub?.status === "trialing" ? "Your free trial has started. " : "Thanks, your payment went through. "}
        {sub?.currentPeriodEnd &&
          `${sub.recurring ? (sub.status === "trialing" ? "Your first charge is on" : "Next renewal") : "Active until"} ${new Date(
            sub.currentPeriodEnd,
          ).toLocaleDateString("en-US", { dateStyle: "long" })}.`}
        {!sub && " It can take a moment to appear; refresh in a few seconds."}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className="btn-ink">
          Browse listings <ArrowRight />
        </Link>
        {sub?.recurring && (
          <button type="button" onClick={openPortal} className="btn-line">
            Manage billing
          </button>
        )}
      </div>
      {portalError && <p role="alert" className="mt-4 border-l-2 border-terracotta pl-3 text-sm text-terracotta">{portalError}</p>}
    </div>
  );
}
