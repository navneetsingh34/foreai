"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DOCUMENT_TYPE_LABELS,
  documentUrl,
  formatBytes,
  listingsApi,
  photoUrl,
  type DocumentRow,
  type DocumentType,
  type PhotoRow,
  type SaleType,
} from "@/lib/listings";
import { FileDoc, Trash } from "../ui/Icons";
import { Select, optionsFrom } from "../admin/Select";

const MB = 1024 * 1024;

/** The notice type staff most likely upload for each sale type. */
const DEFAULT_DOC_TYPE: Record<SaleType, DocumentType> = {
  trustee_sale: "notice_of_trustee_sale",
  sheriff_sale: "sheriff_notice",
  tax_deed: "tax_deed_list",
  reo: "listing_sheet",
  online_auction: "listing_sheet",
  open_market: "listing_sheet",
};

/** Spec 9.2 section 6: drag-and-drop uploads, document type per file, reorderable photos. */
export function MediaManager({
  listingId,
  propertyId,
  saleType,
  onChange,
}: {
  listingId: string;
  propertyId: string;
  saleType: SaleType;
  onChange: () => void;
}) {
  return (
    <div className="space-y-10">
      <Documents listingId={listingId} saleType={saleType} onChange={onChange} />
      <Photos propertyId={propertyId} onChange={onChange} />
    </div>
  );
}

function DropZone({
  accept,
  hint,
  busy,
  onFiles,
}: {
  accept: string;
  hint: string;
  busy: boolean;
  onFiles: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => !busy && input.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !busy && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!busy && e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
      }}
      className={`flex cursor-pointer flex-col items-center justify-center border border-dashed px-6 py-8 text-center transition-colors ${
        over ? "border-terracotta bg-terracotta/5" : "border-ink/40 bg-paper/50 hover:border-terracotta"
      } ${busy ? "cursor-wait opacity-60" : ""}`}
    >
      <p className="font-display text-lg">{busy ? "Uploading…" : "Drop files here, or click to choose"}</p>
      <p className="label mt-2 text-[10px] text-muted">{hint}</p>
      <input
        ref={input}
        type="file"
        multiple
        accept={accept}
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) onFiles([...e.target.files]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** Rejects obviously wrong files before uploading; the server checks the real file type again. */
function precheck(files: File[], exts: string[], maxBytes: number, maxLabel: string) {
  for (const f of files) {
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    if (!exts.includes(ext)) return `${f.name}: only ${exts.map((e) => e.toUpperCase()).join(", ")} files`;
    if (f.size > maxBytes) return `${f.name} is larger than ${maxLabel}`;
  }
  return null;
}

function Documents({ listingId, saleType, onChange }: { listingId: string; saleType: SaleType; onChange: () => void }) {
  const [docs, setDocs] = useState<DocumentRow[] | null>(null);
  const [type, setType] = useState<DocumentType>(DEFAULT_DOC_TYPE[saleType]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => listingsApi.documents(listingId).then((r) => setDocs(r.documents)), [listingId]);
  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);
  useEffect(() => setType(DEFAULT_DOC_TYPE[saleType]), [saleType]);

  // Poll while a PDF's text is still being extracted.
  const extracting = docs?.some((d) => d.mime === "application/pdf" && d.textLength === null);
  useEffect(() => {
    if (!extracting) return;
    const t = setTimeout(() => load().catch(() => undefined), 2000);
    return () => clearTimeout(t);
  }, [extracting, docs, load]);

  async function run(action: () => Promise<{ documents: DocumentRow[] }>) {
    setBusy(true);
    setError(null);
    try {
      setDocs((await action()).documents);
      onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="f-documents" className="scroll-mt-24">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label text-[10px] text-muted">Documents</p>
          <p className="text-xs text-muted">Notices and court papers. PDFs are read for the AI assistant.</p>
        </div>
        <label className="text-xs">
          <span className="label mr-2 text-[10px] text-muted">New uploads are</span>
          <Select
            variant="toolbar"
            className="inline-flex !py-1.5"
            aria-label="Type for new uploads"
            value={type}
            onChange={(v) => setType(v as DocumentType)}
            options={optionsFrom(DOCUMENT_TYPE_LABELS)}
          />
        </label>
      </div>
      <DropZone
        accept=".pdf,.jpg,.jpeg,.png"
        hint="PDF, JPG or PNG · up to 25 MB each"
        busy={busy}
        onFiles={(files) => {
          const bad = precheck(files, ["pdf", "jpg", "jpeg", "png"], 25 * MB, "25 MB");
          if (bad) return setError(bad);
          run(() => listingsApi.uploadDocuments(listingId, files, type));
        }}
      />
      {error && <p className="mt-2 text-sm text-terracotta">{error}</p>}

      {docs && docs.length > 0 && (
        <ul className="mt-4 border-t border-ink/25">
          {docs.map((d) => (
            <li key={d.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-ink/15 py-3 text-sm">
              <FileDoc className="h-5 w-5 text-terracotta" />
              <div className="min-w-0">
                <a href={documentUrl(d.id)} target="_blank" rel="noreferrer" className="block truncate hover:text-terracotta">
                  {d.filename}
                </a>
                <p className="text-xs text-muted">
                  {formatBytes(d.sizeBytes)}
                  {d.mime === "application/pdf" &&
                    (d.textLength === null
                      ? " · Reading text…"
                      : d.textLength === 0
                        ? " · No text found (scanned? AI can’t read it)"
                        : ` · Text ready for AI`)}
                  {d.uploadedBy && ` · ${d.uploadedBy}`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Select
                  variant="compact"
                  className="max-w-[180px]"
                  aria-label={`Type for ${d.filename}`}
                  value={d.type}
                  disabled={busy}
                  onChange={(v) => run(() => listingsApi.updateDocument(d.id, { type: v as DocumentType }))}
                  options={optionsFrom(DOCUMENT_TYPE_LABELS)}
                />
                <label className="flex items-center gap-1.5 text-xs" title="Public documents are shown and downloadable on the site">
                  <input
                    type="checkbox"
                    checked={d.isPublic}
                    disabled={busy}
                    onChange={(e) => run(() => listingsApi.updateDocument(d.id, { isPublic: e.target.checked }))}
                    className="accent-terracotta"
                  />
                  Public
                </label>
                <button
                  type="button"
                  aria-label={`Delete ${d.filename}`}
                  disabled={busy}
                  onClick={() => window.confirm(`Delete ${d.filename}?`) && run(() => listingsApi.deleteDocument(d.id))}
                  className="p-1 text-muted hover:text-terracotta"
                >
                  <Trash className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Photos({ propertyId, onChange }: { propertyId: string; onChange: () => void }) {
  const [photos, setPhotos] = useState<PhotoRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  useEffect(() => {
    listingsApi
      .photos(propertyId)
      .then((r) => setPhotos(r.photos))
      .catch((e: Error) => setError(e.message));
  }, [propertyId]);

  async function run(action: () => Promise<{ photos: PhotoRow[] }>) {
    setBusy(true);
    setError(null);
    try {
      setPhotos((await action()).photos);
      onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  function move(id: string, to: number) {
    if (!photos) return;
    const ids = photos.map((p) => p.id).filter((x) => x !== id);
    ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id);
    if (ids.join() !== photos.map((p) => p.id).join()) run(() => listingsApi.reorderPhotos(propertyId, ids));
  }

  return (
    <div id="f-photos" className="scroll-mt-24">
      <div className="mb-3">
        <p className="label text-[10px] text-muted">Photos (shared by every listing of this property)</p>
        <p className="text-xs text-muted">The first photo is the card image. Drag to reorder.</p>
      </div>
      <DropZone
        accept=".jpg,.jpeg,.png,.webp"
        hint="JPG, PNG or WEBP · up to 10 MB each"
        busy={busy}
        onFiles={(files) => {
          const bad = precheck(files, ["jpg", "jpeg", "png", "webp"], 10 * MB, "10 MB");
          if (bad) return setError(bad);
          run(() => listingsApi.uploadPhotos(propertyId, files));
        }}
      />
      {error && <p className="mt-2 text-sm text-terracotta">{error}</p>}

      {photos && photos.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p, i) => (
            <li
              key={p.id}
              draggable={!busy}
              onDragStart={() => setDragId(p.id)}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId && dragId !== p.id) move(dragId, i);
              }}
              className={`border bg-cream ${dragId === p.id ? "border-terracotta opacity-50" : "border-ink/30"}`}
            >
              <div className="relative aspect-[4/3] bg-paper">
                <img src={photoUrl(p.id)} alt={p.caption ?? ""} className="h-full w-full object-cover" draggable={false} />
                {i === 0 && <span className="label absolute bottom-0 left-0 bg-ink px-2 py-1 text-[9px] text-cream">Card image</span>}
                <button
                  type="button"
                  aria-label="Delete photo"
                  disabled={busy}
                  onClick={() => window.confirm("Delete this photo?") && run(() => listingsApi.deletePhoto(p.id))}
                  className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center bg-cream/90 text-muted hover:text-terracotta"
                >
                  <Trash className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-1 p-1.5">
                <button type="button" aria-label="Move left" disabled={busy || i === 0} onClick={() => move(p.id, i - 1)} className="px-1.5 text-muted hover:text-ink disabled:opacity-30">
                  ←
                </button>
                <input
                  defaultValue={p.caption ?? ""}
                  placeholder="Caption"
                  onBlur={(e) => {
                    const v = e.target.value.trim() || null;
                    if (v !== p.caption) run(() => listingsApi.updatePhoto(p.id, v));
                  }}
                  className="min-w-0 flex-1 bg-transparent px-1 text-xs focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Move right"
                  disabled={busy || i === photos.length - 1}
                  onClick={() => move(p.id, i + 1)}
                  className="px-1.5 text-muted hover:text-ink disabled:opacity-30"
                >
                  →
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
