import type { Metadata } from "next";
import Link from "next/link";
import { PageShell, Section } from "@/components/PageShell";

export const metadata: Metadata = { title: "About · FOREAI" };

export default function AboutPage() {
  return (
    <PageShell
      title={
        <>
          About <em className="text-terracotta">FOREAI</em>
        </>
      }
      intro="Distressed property in Idaho isn’t scarce. It’s hidden, in legal notices, sheriff PDFs and county treasurer lists. FOREAI puts it on one page."
    >
      <Section title="What we do">
        <p>
          FOREAI gathers property listings from different websites and public notices: trustee auctions, sheriff auctions, tax deed auctions,
          bank-owned homes and open-market homes across Idaho. We list them in one place, with photos, key facts and the notice documents,
          so you can search them the way you’d describe them to a friend.
        </p>
      </Section>
      <Section title="What we don’t do">
        <p>
          FOREAI is a listing directory. We don’t own, sell, broker or auction any property, and we aren’t a party to any sale. Every listing
          links back to the original listing, which is where the details are confirmed and where any questions about a property are answered.
        </p>
      </Section>
      <Section title="Ask FOREAI">
        <p>
          Describe the property you want in plain words and FOREAI shows the matching listings. Signed-in members can also ask the assistant
          about a specific listing and its documents.
        </p>
      </Section>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/listings" className="btn-ink">
          Browse listings
        </Link>
        <Link href="/contact" className="btn-line">
          Contact us
        </Link>
      </div>
    </PageShell>
  );
}
