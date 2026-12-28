// Plan AI allowance as shown to customers.

/** 1,500,000 -> "1.5M", 50,000 -> "50K", 800 -> "800". */
export function formatTokens(n: number) {
  const short = (v: number, unit: string) => `${Number.isInteger(v) ? v : v.toFixed(1).replace(/\.0$/, "")}${unit}`;
  if (n >= 1_000_000) return short(n / 1_000_000, "M");
  if (n >= 1_000) return short(n / 1_000, "K");
  return String(n);
}

/** The usage lines at the top of a plan card: always the message allowance, plus tokens when the plan limits them. */
export function usageBullets(plan: { aiMessagesPerMonth: number | null; aiTokensPerMonth: number | null }) {
  const lines = [
    plan.aiMessagesPerMonth === null
      ? "Unlimited AI assistant messages"
      : `${plan.aiMessagesPerMonth.toLocaleString("en-US")} AI assistant messages / month`,
  ];
  if (plan.aiTokensPerMonth !== null) lines.push(`${formatTokens(plan.aiTokensPerMonth)} AI tokens / month`);
  return lines;
}

/** Dispatched on `window` after a message is counted, so the usage meter refreshes. */
export const USAGE_CHANGED = "foreai:usage-changed";
