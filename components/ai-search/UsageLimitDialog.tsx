"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { AiUsage } from "@/lib/account";
import { formatTokens } from "@/lib/usage";
import { ArrowRight } from "../ui/Icons";

/** Shown when a customer has used up their AI allowance: says what they've used, when it resets, and where to upgrade. */
export function UsageLimitDialog({ open, usage, onClose }: { open: boolean; usage: AiUsage | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const byTokens = usage?.blockedBy === "tokens";
  const resets = usage ? new Date(usage.periodEnd).toLocaleDateString("en-US", { dateStyle: "long" }) : null;
  const hasPlan = Boolean(usage?.plan);

  return (
    <dialog
      ref={ref}
      aria-label="AI usage limit reached"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-32px)] max-w-md border border-ink bg-cream p-0 text-ink backdrop:bg-ink/60"
    >
      {open && (
        <div className="relative px-6 pb-7 pt-8 md:px-9 md:pb-9">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center text-muted hover:text-ink"
          >
            ✕
          </button>

          <p className="label flex items-center gap-3 text-terracotta">
            <span className="h-px w-8 bg-terracotta" />
            Limit reached
          </p>
          <h2 className="display mt-4 text-4xl leading-[0.98]">
            You&rsquo;ve used your <em className="text-terracotta">AI allowance</em>.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-muted">
            {hasPlan
              ? `Your ${usage!.plan} plan includes a set amount of AI each billing period, and it's all been used.`
              : "The free allowance is used up for this month. A plan gives you much more."}
            {resets && ` It resets on ${resets}, or you can ${hasPlan ? "upgrade" : "subscribe"} now to keep going.`}
          </p>

          {usage && (
            <dl className="mt-6 border-t border-ink/20 text-sm">
              {usage.limit !== null && (
                <div className="flex justify-between border-b border-ink/20 py-2.5">
                  <dt className={byTokens ? "text-muted" : "font-medium"}>Messages</dt>
                  <dd className={`tabular-nums ${byTokens ? "text-muted" : "font-medium text-terracotta"}`}>
                    {usage.used.toLocaleString("en-US")} / {usage.limit.toLocaleString("en-US")}
                  </dd>
                </div>
              )}
              {usage.tokenLimit !== null && (
                <div className="flex justify-between border-b border-ink/20 py-2.5">
                  <dt className={byTokens ? "font-medium" : "text-muted"}>Tokens</dt>
                  <dd className={`tabular-nums ${byTokens ? "font-medium text-terracotta" : "text-muted"}`}>
                    {formatTokens(usage.tokensUsed)} / {formatTokens(usage.tokenLimit)}
                  </dd>
                </div>
              )}
            </dl>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/pricing" className="btn-accent" onClick={onClose}>
              {hasPlan ? "Upgrade your plan" : "See plans"} <ArrowRight />
            </Link>
            <button type="button" onClick={onClose} className="btn-line">
              Not now
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
