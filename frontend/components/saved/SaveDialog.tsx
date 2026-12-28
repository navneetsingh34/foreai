"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { saved } from "@/lib/saved";
import { useSaved } from "./SavedProvider";

type Target = { id: string; title: string };

/**
 * Pick the one collection a listing is saved in. A new save starts on the default collection,
 * so someone with no collections of their own only has to press Save.
 */
export function SaveDialog({ target, onClose }: { target: Target | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = target !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label="Save listing"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-32px)] max-w-sm overflow-y-auto border border-ink bg-cream p-0 text-left text-ink backdrop:bg-ink/60"
    >
      {target && <Picker key={target.id} target={target} onClose={onClose} />}
    </dialog>
  );
}

function Picker({ target, onClose }: { target: Target; onClose: () => void }) {
  const { collections, setCollections, reload } = useSaved();
  /** `null` until the customer chooses; until then the selection follows what's stored. */
  const [chosen, setChosen] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const current = collections?.filter((c) => c.listingIds.includes(target.id)) ?? [];
  const alreadySaved = current.length > 0;
  // Older saves may sit in several collections: show their own one first, and saving leaves just that.
  const start = current.find((c) => !c.isDefault) ?? current[0] ?? collections?.find((c) => c.isDefault);
  const picked = chosen ?? start?.id ?? null;

  // Fetch fresh, in case something changed in another tab.
  useEffect(() => {
    reload().catch((e) => setError(e.message));
  }, [reload]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const createCollection = (e: React.FormEvent) => {
    e.preventDefault();
    const value = name?.trim();
    if (!value) return;
    run(async () => {
      const created = await saved.create(value);
      // Making a collection while saving means "put it there".
      setChosen(created.id);
      setName(null);
      await reload();
    });
  };

  const save = (ids: string[]) =>
    run(async () => {
      setCollections(await saved.setListing(target.id, ids));
      onClose();
    });

  return (
    <div className="relative px-6 pb-6 pt-7">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center text-muted hover:text-ink">
        ✕
      </button>
      <p className="label text-terracotta">{alreadySaved ? "Saved listing" : "Save listing"}</p>
      <h2 className="display mt-1 pr-8 text-2xl leading-tight">{target.title}</h2>

      {!collections ? (
        <p className="mt-6 text-sm text-muted">Loading your collections…</p>
      ) : (
        <ul role="radiogroup" aria-label="Collection" className="mt-5 max-h-60 overflow-y-auto border-t border-ink/20">
          {collections.map((c) => (
            <li key={c.id} className="border-b border-ink/20">
              <label className="flex cursor-pointer items-center gap-3 py-3">
                <input type="radio" name="collection" checked={picked === c.id} onChange={() => setChosen(c.id)} className="h-4 w-4 accent-terracotta" />
                <span className="min-w-0 flex-1 truncate text-[15px]">{c.name}</span>
                <span className="text-xs tabular-nums text-muted">{c.listingIds.length}</span>
              </label>
            </li>
          ))}
        </ul>
      )}

      {name === null ? (
        <button type="button" onClick={() => setName("")} disabled={!collections} className="mt-3 py-1 text-sm underline decoration-terracotta underline-offset-4">
          + New collection
        </button>
      ) : (
        <form onSubmit={createCollection} className="mt-3 flex items-end gap-3">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Collection name" aria-label="Collection name" className="field" />
          <button type="submit" disabled={busy || !name.trim()} className="btn-line py-2 disabled:opacity-40">
            Create
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-terracotta">
          {error}
        </p>
      )}

      <div className="mt-6 flex items-center gap-3">
        <button type="button" onClick={() => picked && save([picked])} disabled={busy || !picked} className="btn-accent flex-1 disabled:opacity-40">
          Save
        </button>
        {alreadySaved && (
          <button type="button" onClick={() => save([])} disabled={busy} className="btn-line">
            Remove
          </button>
        )}
      </div>
      <Link href="/profile#saved" onClick={onClose} className="mt-4 inline-block text-xs text-muted underline underline-offset-4 hover:text-ink">
        View saved listings
      </Link>
    </div>
  );
}
