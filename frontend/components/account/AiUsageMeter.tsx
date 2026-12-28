"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { assistant, type AiUsage } from "@/lib/account";
import { formatTokens, USAGE_CHANGED } from "@/lib/usage";
import { useAccount } from "./AccountProvider";

/** One labelled progress bar. */
function Bar({ label, used, limit, text }: { label: string; used: number; limit: number; text: string }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100;
  return (
    <div className="mt-3">
      <p className="flex justify-between text-sm">
        <span className="text-muted">{label}</span>
        <span className="font-medium tabular-nums">{text}</span>
      </p>
      <div
        role="progressbar"
        aria-label={`${label} used`}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
        className="mt-1.5 h-1.5 w-full bg-ink/15"
      >
        <div className={`h-full ${pct >= 80 ? "bg-terracotta" : "bg-ink"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** The signed-in customer's AI allowance: messages and tokens used, when it resets, and an upgrade nudge near the limit. */
export function AiUsageMeter() {
  const { me } = useAccount();
  const [usage, setUsage] = useState<AiUsage | null>(null);

  const load = useCallback(() => {
    assistant
      .usage()
      .then(setUsage)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!me) return setUsage(null);
    load();
    window.addEventListener(USAGE_CHANGED, load);
    return () => window.removeEventListener(USAGE_CHANGED, load);
  }, [me, load]);

  if (!usage) return null;
  const unlimited = usage.limit === null && usage.tokenLimit === null;
  const out = usage.blockedBy !== null;
  const near = (used: number, limit: number | null) => limit !== null && limit > 0 && used / limit >= 0.8;
  const low = !out && (near(usage.used, usage.limit) || near(usage.tokensUsed, usage.tokenLimit));

  return (
    <div className="border-t border-ink px-6 py-5">
      <p className="label text-terracotta">AI usage</p>
      {usage.limit !== null ? (
        <Bar label="Messages" used={usage.used} limit={usage.limit} text={`${usage.used.toLocaleString("en-US")} / ${usage.limit.toLocaleString("en-US")}`} />
      ) : (
        <p className="mt-3 text-sm">
          <span className="font-medium">{usage.used.toLocaleString("en-US")}</span> <span className="text-muted">messages · unlimited</span>
        </p>
      )}
      {usage.tokenLimit !== null && (
        <Bar label="Tokens" used={usage.tokensUsed} limit={usage.tokenLimit} text={`${formatTokens(usage.tokensUsed)} / ${formatTokens(usage.tokenLimit)}`} />
      )}
      <p className="mt-3 text-xs text-muted">
        {usage.plan ?? "Free allowance"} · resets {new Date(usage.periodEnd).toLocaleDateString("en-US", { dateStyle: "medium" })}
      </p>
      {!unlimited && (out || low) && (
        <Link href="/pricing" className="mt-3 inline-block text-xs text-ink underline decoration-terracotta underline-offset-4">
          {out ? (usage.plan ? "Limit reached, upgrade your plan" : "Limit reached, choose a plan") : "Running low, see plans"}
        </Link>
      )}
    </div>
  );
}
