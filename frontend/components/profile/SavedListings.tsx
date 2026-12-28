"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { photoUrl } from "@/lib/listings";
import { saved, type Collection, type CollectionItems } from "@/lib/saved";
import { PropertyCard } from "../property/PropertyCard";
import { useSaved } from "../saved/SavedProvider";
import { useConfirm } from "../ui/ConfirmProvider";
import { DotsMenu, type MenuItem } from "./DotsMenu";
import { Folder } from "../ui/Icons";

const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

/** The questions asked before anything is removed. */
const confirmClear = (name: string) => ({
  title: `Empty “${name}”?`,
  message: "All saved listings will be removed from this collection.",
  confirmLabel: "Remove all",
});
const confirmDelete = (name: string) => ({
  title: `Delete “${name}”?`,
  message: "Listings saved only here will no longer be saved.",
  confirmLabel: "Delete",
});
const CONFIRM_DELETE_ALL = {
  title: "Delete everything?",
  message: "All your collections will be deleted and every saved listing removed. This can’t be undone.",
  confirmLabel: "Delete all",
};

/**
 * With only the default collection, the saved listings are shown straight away.
 * Once the customer has made their own, collections are shown as folders to open.
 */
export function SavedListings() {
  const { collections, reload } = useSaved();
  const openId = useSearchParams().get("collection");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    reload().catch(() => setFailed(true));
  }, [reload]);

  const open = collections?.find((c) => c.id === openId);
  const folders = !!collections && collections.length > 1;
  const shown = open ?? (folders ? undefined : collections?.[0]);
  const [error, setError] = useState("");
  const confirm = useConfirm();

  async function deleteAll() {
    if (!(await confirm(CONFIRM_DELETE_ALL))) return;
    setError("");
    try {
      await saved.removeAll();
      await reload();
    } catch (e) {
      setError(message(e));
    }
  }

  return (
    <section id="saved" className="mt-14 border-t border-ink pt-8">
      {!collections ? (
        <p className="text-muted">{failed ? "Saved listings are unavailable right now. Please try again in a few minutes." : "Loading your saved listings…"}</p>
      ) : shown ? (
        <CollectionView key={shown.id} collection={shown} folders={folders} />
      ) : (
        <>
          <Heading title="My collections" menu={[{ label: "Delete all", onClick: deleteAll }]} />
          {error && (
            <p role="alert" className="mt-3 text-sm text-terracotta">
              {error}
            </p>
          )}
          <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {collections.map((c) => (
              <li key={c.id}>
                <FolderTile collection={c} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Title row with "New collection" and a ⋮ menu for everything else. */
function Heading({ title, menu }: { title: string; menu: MenuItem[] }) {
  const { reload } = useSaved();
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await saved.create(name!.trim());
      setName(null);
      await reload();
    } catch (err) {
      setError(message(err));
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="display break-words text-4xl md:text-5xl">{title}</h2>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => setName("")} className="btn-ink">
            + New collection
          </button>
          {menu.length > 0 && <DotsMenu label={`Options for ${title}`} items={menu} className="border border-ink" />}
        </div>
      </div>
      {name !== null && (
        <NameForm value={name} onChange={setName} onSubmit={create} onCancel={() => setName(null)} submit="Create" />
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-terracotta">
          {error}
        </p>
      )}
    </>
  );
}

function NameForm({
  value,
  onChange,
  onSubmit,
  onCancel,
  submit,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  submit: string;
}) {
  return (
    <form onSubmit={onSubmit} className="mt-4 flex max-w-md flex-wrap items-end gap-3">
      <input autoFocus value={value} onChange={(e) => onChange(e.target.value)} maxLength={60} placeholder="Collection name" aria-label="Collection name" className="field min-w-[180px] flex-1" />
      <button type="submit" disabled={!value.trim()} className="btn-accent disabled:opacity-40">
        {submit}
      </button>
      <button type="button" onClick={onCancel} className="btn-line">
        Cancel
      </button>
    </form>
  );
}

/** A collection shown as a folder, with up to three of its photos and a ⋮ menu. */
function FolderTile({ collection: c }: { collection: Collection }) {
  const router = useRouter();
  const { reload } = useSaved();
  const confirm = useConfirm();
  const [newName, setNewName] = useState<string | null>(null);
  const [error, setError] = useState("");
  const photos = c.coverPhotoIds;
  const href = `/profile?collection=${c.id}#saved`;

  async function run(action: () => Promise<unknown>) {
    setError("");
    try {
      await action();
      await reload();
    } catch (e) {
      setError(message(e));
    }
  }

  const rename = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await saved.rename(c.id, newName!.trim());
      setNewName(null);
    });
  };

  // The default collection always exists, so it can be emptied but not renamed or deleted.
  const menu: MenuItem[] = [
    { label: "Open", onClick: () => router.push(href) },
    ...(c.isDefault ? [] : [{ label: "Rename", onClick: () => setNewName(c.name) }]),
    ...(c.listingIds.length ? [{ label: "Remove all listings", onClick: async () => (await confirm(confirmClear(c.name))) && run(() => saved.clear(c.id)) }] : []),
    ...(c.isDefault ? [] : [{ label: "Delete collection", onClick: async () => (await confirm(confirmDelete(c.name))) && run(() => saved.remove(c.id)) }]),
  ];

  return (
    <>
      <div className="border border-ink">
        <Link href={href} aria-label={`Open ${c.name}`} className="grid aspect-[4/3] grid-cols-3 grid-rows-2 gap-px overflow-hidden bg-paper">
          {photos.length === 0 ? (
            <span className="col-span-3 row-span-2 flex items-center justify-center text-muted">
              <Folder className="h-14 w-14" />
            </span>
          ) : (
            photos.map((id, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${id}-${i}`}
                src={photoUrl(id)}
                alt=""
                className={`img-fill min-h-0 ${photos.length === 1 ? "col-span-3 row-span-2" : i === 0 ? "col-span-2 row-span-2" : photos.length === 2 ? "row-span-2" : ""}`}
              />
            ))
          )}
        </Link>
        <div className="flex items-center border-t border-ink pr-1">
          <Link href={href} className="group flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
            <Folder className="h-5 w-5 shrink-0 text-terracotta" />
            <span className="min-w-0 flex-1 truncate font-display text-lg group-hover:text-terracotta">{c.name}</span>
            <span className="text-xs tabular-nums text-muted">{c.listingIds.length}</span>
          </Link>
          <DotsMenu label={`Options for ${c.name}`} items={menu} />
        </div>
      </div>
      {newName !== null && <NameForm value={newName} onChange={setNewName} onSubmit={rename} onCancel={() => setNewName(null)} submit="Save name" />}
      {error && (
        <p role="alert" className="mt-2 text-sm text-terracotta">
          {error}
        </p>
      )}
    </>
  );
}

function CollectionView({ collection, folders }: { collection: Collection; folders: boolean }) {
  const router = useRouter();
  const { collections, reload } = useSaved();
  const confirm = useConfirm();
  const [data, setData] = useState<CollectionItems | null>(null);
  const [newName, setNewName] = useState<string | null>(null);
  const [error, setError] = useState("");

  // `collections` changes after any save or removal, so the grid stays in step.
  useEffect(() => {
    saved
      .items(collection.id)
      .then(setData)
      .catch((e) => setError(message(e)));
  }, [collection.id, collections]);

  async function run(action: () => Promise<void>) {
    setError("");
    try {
      await action();
    } catch (e) {
      setError(message(e));
    }
  }

  const rename = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await saved.rename(collection.id, newName!.trim());
      setNewName(null);
      await reload();
    });
  };

  const clear = async () => {
    if (!(await confirm(confirmClear(collection.name)))) return;
    run(async () => {
      await saved.clear(collection.id);
      await reload();
    });
  };

  const destroy = async () => {
    if (!(await confirm(confirmDelete(collection.name)))) return;
    run(async () => {
      await saved.remove(collection.id);
      router.replace("/profile#saved");
      await reload();
    });
  };

  return (
    <>
      {folders && (
        <Link href="/profile#saved" className="label mb-4 inline-block py-2 text-muted hover:text-terracotta">
          ← All collections
        </Link>
      )}
      <Heading
        title={collection.name}
        menu={[
          ...(collection.isDefault ? [] : [{ label: "Rename", onClick: () => setNewName(collection.name) }]),
          ...(collection.listingIds.length ? [{ label: "Remove all listings", onClick: clear }] : []),
          ...(collection.isDefault ? [] : [{ label: "Delete collection", onClick: destroy }]),
        ]}
      />

      {newName !== null && <NameForm value={newName} onChange={setNewName} onSubmit={rename} onCancel={() => setNewName(null)} submit="Save name" />}

      {error && (
        <p role="alert" className="mt-3 text-sm text-terracotta">
          {error}
        </p>
      )}

      {!data && !error && <p className="mt-8 text-muted">Loading…</p>}

      {data && data.unavailable > 0 && (
        <p className="mt-6 border-l-2 border-terracotta pl-4 text-sm text-muted">
          {data.unavailable} saved {data.unavailable === 1 ? "listing is" : "listings are"} no longer available on FOREAI.
        </p>
      )}

      {data && data.items.length === 0 && (
        <div className="mt-8 border border-dashed border-ink/40 px-6 py-14 text-center">
          <p className="display text-3xl">Nothing saved here yet.</p>
          <p className="mt-2 text-muted">
            Press the bookmark on any listing.{" "}
            <Link href="/listings" className="text-ink underline decoration-terracotta underline-offset-4">
              Browse listings
            </Link>
          </p>
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className="mt-8 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((p) => (
            <div key={p.id}>
              <PropertyCard p={p} />
              <button
                type="button"
                onClick={() =>
                  run(async () => {
                    await saved.removeFrom(collection.id, p.id);
                    await reload();
                  })
                }
                className="mt-2 py-2 text-xs text-muted underline underline-offset-4 hover:text-terracotta"
              >
                Remove from {collection.name}
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
