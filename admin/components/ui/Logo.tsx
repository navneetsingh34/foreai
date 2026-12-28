import Link from "next/link";

export function Logo({ tone = "ink", size = "md" }: { tone?: "ink" | "light"; size?: "md" | "lg" }) {
  return (
    <Link
      href="/"
      className={`font-display font-semibold tracking-[-0.04em] ${
        size === "lg" ? "text-3xl" : "text-[26px]"
      } ${tone === "light" ? "text-cream" : "text-ink"}`}
    >
      FORE<span className="italic text-terracotta">AI</span>
    </Link>
  );
}
