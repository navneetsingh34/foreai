import { AdminShell } from "@/components/admin/AdminShell";
import { PropertyView } from "@/components/listings/PropertyView";

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AdminShell active="listings" kicker="Listings / Property" title="Property">
      <PropertyView id={id} />
    </AdminShell>
  );
}
