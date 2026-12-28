import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { ListingsList } from "@/components/listings/ListingsList";
import { Plus } from "@/components/ui/Icons";

export default function ListingsPage() {
  return (
    <AdminShell
      active="listings"
      kicker="Idaho foreclosure listings"
      title="Listings"
      actions={
        <Link href="/listings/new" className="btn-accent">
          <Plus /> Add listing
        </Link>
      }
    >
      <ListingsList />
    </AdminShell>
  );
}
