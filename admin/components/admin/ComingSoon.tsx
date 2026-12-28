import Link from "next/link";

/** Placeholder for screens that aren't built yet, so nothing in the panel shows made-up data. */
export function ComingSoon({ what }: { what: string }) {
  return (
    <div className="max-w-2xl border border-dashed border-ink/40 bg-paper/50 px-8 py-14">
      <p className="label text-terracotta">Coming soon</p>
      <p className="display mt-3 text-4xl leading-tight">{what}</p>
      <p className="mt-6 text-sm text-muted">
        In the meantime, manage listings from{" "}
        <Link href="/listings" className="text-ink underline decoration-terracotta underline-offset-4">
          Listings
        </Link>
        .
      </p>
    </div>
  );
}
