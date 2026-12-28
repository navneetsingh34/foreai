import { AdminShell } from "@/components/admin/AdminShell";
import { UsersManager } from "@/components/admin/UsersManager";

export default function UsersPage() {
  return (
    <AdminShell active="users" kicker="Customers" title="Users">
      <UsersManager />
    </AdminShell>
  );
}
