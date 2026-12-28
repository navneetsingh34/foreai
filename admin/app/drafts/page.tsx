import { AdminShell } from "@/components/admin/AdminShell";
import { DraftsHub } from "@/components/listings/DraftsHub";

export default function DraftsPage() {
  return (
    <AdminShell active="drafts" kicker="Waiting for approval" title="Drafts">
      <DraftsHub />
    </AdminShell>
  );
}
