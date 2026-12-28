import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Hero } from "@/components/home/Hero";
import { Listings } from "@/components/home/Listings";
import { AboutBand, HowItWorks } from "@/components/home/HowItWorks";
import type { ListingSearch } from "@/lib/listings";

const KEYS = ["listingType", "q", "minBeds", "maxPrice", "sort", "page"] as const;

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const search: ListingSearch = {};
  for (const k of KEYS) {
    const v = sp[k];
    if (typeof v === "string" && v) search[k] = v.slice(0, 100);
  }
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Listings search={search} />
        <HowItWorks />
        <AboutBand />
      </main>
      <SiteFooter />
    </>
  );
}
