import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminGreeting } from "@/components/admin/AdminSession";
import { Dashboard } from "@/components/admin/Dashboard";
import { Plus } from "@/components/ui/Icons";

export default function AdminDashboard() {
  return (
    <AdminShell
      active="dashboard"
      kicker="Dashboard"
      title={<AdminGreeting />}
      actions={
        <Link href="/listings/new" className="btn-accent">
          <Plus /> Add listing
        </Link>
      }
    >
      <Dashboard />
    </AdminShell>
  );
}
