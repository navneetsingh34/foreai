import { AdminShell } from "@/components/admin/AdminShell";
import { SourcesTable } from "@/components/listings/SourcesTable";

export default function SourcesPage() {
  return (
    <AdminShell active="sources" kicker="Reference" title="Sources">
      <SourcesTable />
    </AdminShell>
  );
}
