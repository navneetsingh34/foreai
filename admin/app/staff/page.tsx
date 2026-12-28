import { AdminShell } from "@/components/admin/AdminShell";
import { StaffManager } from "@/components/admin/StaffManager";

export default function StaffPage() {
  return (
    <AdminShell active="staff" kicker="Team" title="Staff">
      <StaffManager />
    </AdminShell>
  );
}
