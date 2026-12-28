"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye } from "../ui/Icons";

// Same URL as documentUrl() in lib/listings.ts; repeated so this client component doesn't pull in the server-side fetchers.
const documentUrl = (id: string) => `/api/v1/public/documents/${id}`;

type Props = { id: string; mime: string; filename: string; title: string };

/** "View" shows the document in a popup on the page; "Download" saves the file. */
export function DocumentActions({ id, mime, filename, title }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`View ${filename}`}
        className="inline-flex h-9 items-center gap-2 border border-ink bg-ink px-3 text-[13px] font-medium text-cream hover:border-terracotta hover:bg-terracotta"
      >
        <Eye className="h-4 w-4" /> View
      </button>
      <a
        href={documentUrl(id)}
        download={filename}
        aria-label={`Download ${filename}`}
        className="inline-flex h-9 items-center gap-2 border border-ink px-3 text-[13px] font-medium hover:bg-ink hover:text-cream"
      >
        <Download className="h-4 w-4" /> Download
      </a>
      {open && <Viewer {...{ id, mime, filename, title }} onClose={() => setOpen(false)} />}
    </>
  );
}

function Viewer({ id, mime, filename, title, onClose }: Props & { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const isImage = mime.startsWith("image/");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const lock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = lock;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto h-[92dvh] w-[calc(100%-24px)] max-w-5xl border border-ink bg-cream p-0 text-ink backdrop:bg-ink/70 md:h-[90dvh]"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 border-b border-ink px-4 py-3 md:px-6">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xl leading-tight">{title}</p>
            <p className="truncate text-xs text-muted">{filename}</p>
          </div>
          <a
            href={documentUrl(id)}
            download={filename}
            className="inline-flex h-9 shrink-0 items-center gap-2 border border-ink px-3 text-[13px] font-medium hover:bg-ink hover:text-cream"
          >
            <Download className="h-4 w-4" /> <span className="hidden sm:inline">Download</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center border border-ink hover:bg-ink hover:text-cream"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 bg-paper">
          {isImage ? (
            <div className="flex h-full items-center justify-center overflow-auto p-4">
              <img src={documentUrl(id)} alt={title} className="max-h-full max-w-full object-contain" />
            </div>
          ) : (
            <iframe src={`${documentUrl(id)}#view=FitH&navpanes=0`} title={title} className="h-full w-full border-0" />
          )}
        </div>
      </div>
    </dialog>
  );
}
