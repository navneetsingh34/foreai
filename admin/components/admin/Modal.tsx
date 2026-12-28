"use client";

import { useEffect, useRef } from "react";

/** Themed modal on <dialog>: Esc or the backdrop closes it, focus stays inside. Children mount only while open. */
export function Modal({
  open,
  onClose,
  locked = false,
  label,
  wide = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** While true (e.g. a request is in flight) Esc and the backdrop don't close it. */
  locked?: boolean;
  label: string;
  /** Roomier card for detail views. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !locked) onClose();
      }}
      className={`w-[calc(100%-32px)] ${wide ? "max-w-2xl" : "max-w-md"} border border-ink bg-cream p-0 text-ink backdrop:bg-ink/60`}
    >
      {open && (
        <div className="relative">
          <button
            type="button"
            onClick={onClose}
            disabled={locked}
            aria-label="Close"
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center text-muted hover:text-ink disabled:opacity-40"
          >
            ✕
          </button>
          {children}
        </div>
      )}
    </dialog>
  );
}
