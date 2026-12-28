import { AdminShell } from "@/components/admin/AdminShell";
import { UsageManager } from "@/components/admin/UsageManager";

export default function UsagePage() {
  return (
    <AdminShell active="usage" kicker="Subscriptions" title="AI usage">
      <UsageManager />
    </AdminShell>
  );
}
