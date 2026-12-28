/** Small "Coming soon" marker for features that aren't connected yet. */
export function SoonTag({ tone = "ink" }: { tone?: "ink" | "light" }) {
  return (
    <span className={`label inline-block border px-1.5 py-0.5 text-[9px] ${tone === "light" ? "border-cream/40 text-cream/70" : "border-terracotta text-terracotta"}`}>
      Coming soon
    </span>
  );
}
