import { DOCUMENT_TYPE_LABELS, formatDate, type ListingDetail } from "@/lib/listings";
import { FileDoc } from "../ui/Icons";
import { DocumentActions } from "./DocumentActions";

const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export function DocumentsList({ docs }: { docs: ListingDetail["documents"] }) {
  if (docs.length === 0) {
    return <p className="border-t border-ink pt-4 text-sm text-muted">No documents have been published for this listing yet.</p>;
  }
  return (
    <ul className="border-t border-ink">
      {docs.map((d, i) => (
        <li key={d.id} className="group flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-ink/25 py-4">
          <span className="label w-6 text-muted">{String(i + 1).padStart(2, "0")}</span>
          <FileDoc className="h-6 w-6 shrink-0 text-terracotta" />
          <div className="min-w-0 flex-1 basis-48">
            <p className="truncate font-display text-lg leading-tight">{DOCUMENT_TYPE_LABELS[d.type] ?? "Document"}</p>
            <p className="mt-0.5 truncate text-xs text-muted">
              {d.mime === "application/pdf" ? "PDF" : "Image"} · {size(d.sizeBytes)}
              {d.recordedDate && ` · recorded ${formatDate(d.recordedDate)}`} · {d.filename}
            </p>
          </div>
          <div className="flex shrink-0 gap-2 pl-10 sm:pl-0">
            <DocumentActions id={d.id} mime={d.mime} filename={d.filename} title={DOCUMENT_TYPE_LABELS[d.type] ?? "Document"} />
          </div>
        </li>
      ))}
    </ul>
  );
}
