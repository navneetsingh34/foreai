import { AdminShell } from "@/components/admin/AdminShell";
import { PlansManager } from "@/components/admin/PlansManager";

export default function PlansPage() {
  return (
    <AdminShell active="plans" kicker="Subscriptions" title="Plans">
      <PlansManager />
    </AdminShell>
  );
}
