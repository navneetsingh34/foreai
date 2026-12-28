import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ListingForm } from "@/components/listings/ListingForm";

export default function NewListingPage() {
  return (
    <AdminShell active="add" kicker="Listings / New" title="Add a listing">
      <Suspense fallback={null}>
        <ListingForm />
      </Suspense>
    </AdminShell>
  );
}
