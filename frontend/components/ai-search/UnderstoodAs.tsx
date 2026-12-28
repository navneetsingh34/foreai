import Link from "next/link";
import { chips } from "./ai-search";
import type { ListingSearch } from "@/lib/listings";
import { parseSearch } from "@/lib/parse-search";

const EXAMPLES = ["3 bed house in Meridian under $450k", "Bank-owned homes in Nampa", "Cheapest auctions in Ada county"];

/** Under the AI box: what the sentence was turned into (each part removable), and what couldn't be used. */
export function UnderstoodAs({ search, ai, skip, none, why = "" }: { search: ListingSearch; ai: string; skip: string; none: boolean; why?: string }) {
  const active = chips(search);
  const skipped = skip.split(",").filter(Boolean);

  const without = (key: string, rest: string) => {
    const qs = new URLSearchParams(Object.entries({ ...search, [key]: rest, page: "", ai, skip }).filter(([, v]) => v) as [string, string][]);
    return `/listings?${qs}#results`;
  };

  return (
    <div className="mt-4 border-l-2 border-terracotta pl-4 text-sm">
      <p>
        Results for <strong className="font-semibold">&ldquo;{ai}&rdquo;</strong>
      </p>

      {active.length > 0 && (
        <ul aria-label="Understood as" className="mt-2 flex flex-wrap items-center gap-2">
          <li className="text-muted">Understood as</li>
          {active.map((c) => (
            <li key={`${c.key}-${c.label}`}>
              <Link href={without(c.key, c.rest)} aria-label={`Remove ${c.label}`} className="inline-flex items-center gap-2 rounded-sm border border-ink/40 px-3 py-1.5 hover:border-terracotta hover:text-terracotta">
                {c.label} <span aria-hidden>✕</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {why === "signin" && (
        <p className="mt-2 text-muted">
          These results come from our basic word search. <Link href="/login" className="underline decoration-terracotta underline-offset-4 hover:text-ink">Sign in</Link> (it&rsquo;s free) to use the AI search.
        </p>
      )}
      {why === "limit" && <p className="mt-2 text-muted">You&rsquo;ve used this month&rsquo;s free AI messages, so these results come from our basic word search. It resets at the start of next month.</p>}

      {skipped.length > 0 && <p className="mt-2 text-muted">We can&rsquo;t filter by: {skipped.join(", ")}.</p>}

      {none && (
        <>
          <p className="mt-2">We couldn&rsquo;t find anything to filter by, so every listing is shown. Try one of these:</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {EXAMPLES.map((e) => (
              <li key={e}>
                {/* Read by the word rules on the next page load, so it works with or without the AI. */}
                <Link href={exampleHref(e)} className="inline-block rounded-sm border border-ink/40 px-3 py-1.5 hover:border-terracotta hover:text-terracotta">
                  {e}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const exampleHref = (e: string) => `/listings?${new URLSearchParams({ ...parseSearch(e).params, ai: e })}#results`;
