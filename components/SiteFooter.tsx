import Link from "next/link";
import { SoonTag } from "./ui/SoonTag";

// The admin panel is a separate app (../admin), deployed on its own domain.
const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:3001";

const city = (c: string): [string, string] => [c, `/?q=${encodeURIComponent(c)}#listings`];

const cols: { h: string; items: [string, string][] }[] = [
  {
    h: "Browse",
    items: [
      ["Auctions", "/?listingType=defaulted_auction#listings"],
      ["Bank-owned", "/?listingType=foreclosure#listings"],
      ["Open market", "/?listingType=open_for_sale#listings"],
      ["Upcoming auctions", "/?sort=sale_date#listings"],
    ],
  },
  { h: "Cities", items: ["Boise", "Meridian", "Nampa", "Caldwell", "Idaho Falls", "Coeur d’Alene"].map(city) },
  {
    h: "Company",
    items: [
      ["About", "/about"],
      ["Contact", "/contact"],
      ["How it works", "/#how"],
      ["Pricing", "/pricing"],
      ["Privacy Policy", "/privacy"],
      ["Terms & Conditions", "/terms"],
      ["Admin", `${ADMIN_URL}/login`],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer id="contact" className="bg-ink text-cream">
      <div className="mx-auto max-w-page px-4 pt-16 md:px-10 md:pt-24">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="display text-4xl leading-[1.05] md:text-5xl">
              Get the week&rsquo;s new listings <em className="text-terracotta">first</em>, in your inbox.
            </p>
            <div className="mt-8 flex max-w-md items-center justify-between gap-4 border-b border-cream/30 py-3">
              <span className="text-cream/50">Weekly email alerts</span>
              <SoonTag tone="light" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-6 md:col-start-7">
            {cols.map((c) => (
              <div key={c.h}>
                <p className="label mb-4 text-cream/50">{c.h}</p>
                <ul className="text-[15px]">
                  {c.items.map(([label, href]) => (
                    <li key={label}>
                      <Link href={href} className="block py-2 hover:text-terracotta">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-20 border-t border-cream/25 pt-4">
          <p className="select-none font-display text-[22vw] font-semibold leading-[0.8] tracking-[-0.06em] md:text-[17vw]">
            FORE<span className="italic text-terracotta">AI</span>
          </p>
        </div>

        <div className="flex flex-col gap-2 border-t border-cream/25 py-6 text-xs text-cream/50 sm:flex-row sm:justify-between">
          <span>© 2026 FOREAI · Listings gathered from different websites and public Idaho notices.</span>
          <span>A listing directory only. Always verify the details at the original source.</span>
        </div>
      </div>
    </footer>
  );
}
