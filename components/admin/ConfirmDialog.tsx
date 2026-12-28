"use client";

import { useEffect, useRef } from "react";

/** Themed replacement for window.confirm, built on <dialog> (Esc closes, focus stays inside). */
export function ConfirmDialog({
  open,
  kicker = "Please confirm",
  title,
  children,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  kicker?: string;
  title: string;
  children?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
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
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(e) => {
        // Clicking the dimmed backdrop (the dialog element itself) cancels.
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
      className="w-[calc(100%-32px)] max-w-md border border-ink bg-cream p-0 text-left text-ink backdrop:bg-ink/60"
    >
      <div className="p-7">
        <p className="label text-terracotta">{kicker}</p>
        <h2 className="display mt-2 text-3xl leading-tight">{title}</h2>
        {children && <div className="mt-3 text-sm leading-relaxed text-muted">{children}</div>}
      </div>
      <div className="flex justify-end gap-2 border-t border-ink bg-paper px-7 py-4">
        <button type="button" onClick={onCancel} disabled={busy} className="btn-line py-2.5 disabled:opacity-50">
          {cancelLabel}
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} autoFocus className="btn-accent py-2.5 disabled:opacity-60">
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
