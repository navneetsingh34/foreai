import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PropertyChat } from "@/components/ai-search/PropertyChat";
import { Logo } from "@/components/ui/Logo";
import { getListing, place, title } from "@/lib/listings";

export const metadata: Metadata = { title: "Ask AI about this property · FOREAI" };

/** The chat about one listing, on a page of its own. The panel on the property page sends visitors here. */
export default async function AskPage({ params }: { params: Promise<{ id: string }> }) {
  const l = await getListing((await params).id);
  if (!l) notFound();

  return (
    <div className="flex h-[100dvh] flex-col">
      <header className="flex items-center justify-between border-b border-ink px-4 py-3 md:px-8">
        <div className="flex items-center gap-6">
          <Logo />
          <span className="label hidden text-muted md:inline">AI Assistant</span>
        </div>
        <Link href={`/property/${l.id}`} className="label hover:text-terracotta">← Back to the property</Link>
      </header>

      <PropertyChat key={l.id} listingId={l.id} title={title(l)} place={place(l)} />
    </div>
  );
}
