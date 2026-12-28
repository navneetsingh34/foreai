/** Small in-theme loader, centred in whatever space it is given. */
export function PanelLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-24">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-terracotta" />
      <span className="label text-muted">{label}</span>
    </div>
  );
}
