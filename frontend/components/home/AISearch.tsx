import Link from "next/link";
import { AiSearchBox } from "../ai-search/AiSearchBox";

/** Quick searches; each opens the listings page with those filters applied. */
const examples: [string, string][] = [
  ["Upcoming auctions", "/listings?listingType=defaulted_auction&sort=sale_date"],
  ["Bank-owned homes", "/listings?listingType=foreclosure"],
  ["3+ beds under $500k", "/listings?minBeds=3&maxPrice=500000"],
  ["Canyon County", "/listings?q=Canyon"],
  ["Boise", "/listings?q=Boise"],
];

/** The home page's search box: describe the home in words, and the results open on the listings page. */
export function AISearch() {
  return (
    <div>
      <AiSearchBox />

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 scrollbar-none md:flex-wrap md:overflow-visible">
        <span className="label shrink-0 self-center pr-2 text-muted">Try —</span>
        {examples.map(([label, href]) => (
          <Link
            key={label}
            href={href}
            className="shrink-0 rounded-sm border border-ink/30 px-3 py-1.5 text-[13px] hover:border-ink hover:bg-ink hover:text-cream"
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
