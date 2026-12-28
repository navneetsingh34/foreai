import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { BillingSuccess } from "@/components/BillingSuccess";

export const metadata: Metadata = { title: "Payment received · FOREAI" };

export default async function BillingSuccessPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-page px-4 py-16 md:px-10 md:py-24">
        <BillingSuccess sessionId={session_id ?? null} />
      </main>
      <SiteFooter />
    </>
  );
}
