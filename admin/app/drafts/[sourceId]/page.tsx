import { AdminShell } from "@/components/admin/AdminShell";
import { SourceDrafts } from "@/components/listings/DraftsHub";

export default async function SourceDraftsPage({ params }: { params: Promise<{ sourceId: string }> }) {
  const { sourceId } = await params;
  return (
    <AdminShell active="drafts" kicker="Drafts / By website" title="Drafts from one website">
      <SourceDrafts key={sourceId} sourceId={sourceId} />
    </AdminShell>
  );
}
