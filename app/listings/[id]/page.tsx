import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ListingForm } from "@/components/listings/ListingForm";

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AdminShell active="listings" kicker="Listings / Edit" title="Edit listing">
      <Suspense fallback={null}>
        {/* key: switching listings (e.g. "Create REO listing") starts a fresh form */}
        <ListingForm key={id} listingId={id} />
      </Suspense>
    </AdminShell>
  );
}
