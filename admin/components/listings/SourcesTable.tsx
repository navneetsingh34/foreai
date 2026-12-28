"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { listingsApi, SOURCE_ROLE_LABELS, type SourceInput, type SourceRow } from "@/lib/listings";
import { useAdminUser } from "../admin/AdminSession";
import { PanelLoader } from "../ui/PanelLoader";
import { Modal } from "../admin/Modal";
import { Plus } from "../ui/Icons";
import { NumberField, SelectField, TextArea, TextField } from "./fields";

const EMPTY: SourceInput = {
  name: "", website: "https://", category: "", role: "listing_source",
  feedsListingType: null, accessMethod: null, priority: null, mvp: null, notes: null,
};

/** Spec 9.4: the source catalog with listing counts. Only the admin can add or edit. */
export function SourcesTable() {
  const isAdmin = useAdminUser()?.role === "ADMIN";
  const [sources, setSources] = useState<SourceRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; values: SourceInput } | null>(null);

  const load = useCallback(() => {
    listingsApi
      .sources()
      .then((r) => setSources(r.sources))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const groups = (Object.keys(SOURCE_ROLE_LABELS) as SourceRow["role"][]).map((role) => ({
    role,
    rows: (sources ?? []).filter((s) => s.role === role),
  }));

  return (
    <div className="max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-2xl text-sm text-muted">
          Where staff copy listings from. Listing sources supply sales; enrichment sources (assessor, recorder, GIS) fill in
          facts. Partner and paid sources aren’t used yet.
        </p>
        {isAdmin && (
          <button type="button" onClick={() => setEditing({ id: null, values: EMPTY })} className="btn-accent py-2.5">
            <Plus /> Add source
          </button>
        )}
      </div>
      {error && <p className="mb-4 text-sm text-terracotta">{error}</p>}
      {!sources && !error && <PanelLoader />}

      {sources &&
        groups.map(
          (g) =>
            g.rows.length > 0 && (
              <section key={g.role} className="mb-10">
                <div className="flex items-baseline justify-between border-b border-ink pb-2">
                  <h2 className="display text-2xl">{SOURCE_ROLE_LABELS[g.role]}</h2>
                  <span className="label text-[10px] text-muted">{g.rows.length}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead>
                      <tr className="label border-b border-ink/25 text-[10px] text-muted">
                        <th className="py-2.5 pr-4 font-semibold">Source</th>
                        <th className="py-2.5 pr-4 font-semibold">Category</th>
                        <th className="py-2.5 pr-4 font-semibold">Feeds</th>
                        <th className="py-2.5 pr-4 font-semibold">What staff can copy</th>
                        <th className="py-2.5 pr-4 text-right font-semibold">Listings</th>
                        {isAdmin && <th className="py-2.5" />}
                      </tr>
                    </thead>
                    <tbody>
                      {g.rows.map((s) => (
                        <tr key={s.id} className="border-b border-ink/15 align-top">
                          <td className="py-3 pr-4">
                            <a href={s.website} target="_blank" rel="noreferrer" className="font-display text-base hover:text-terracotta">
                              {s.name} ↗
                            </a>
                            <p className="max-w-[220px] truncate text-xs text-muted">{s.website.replace(/^https?:\/\//, "")}</p>
                          </td>
                          <td className="py-3 pr-4">{s.category}</td>
                          <td className="py-3 pr-4 text-xs">{s.feedsListingType?.replace(/_/g, " ") ?? "—"}</td>
                          <td className="max-w-[320px] py-3 pr-4 text-xs text-muted">{s.notes ?? "—"}</td>
                          <td className="py-3 pr-4 text-right tabular-nums">
                            {s.listingCount > 0 ? (
                              <Link href={`/listings?sourceId=${s.id}`} className="underline decoration-terracotta underline-offset-4">
                                {s.listingCount}
                              </Link>
                            ) : (
                              <span className="text-muted">0</span>
                            )}
                          </td>
                          {isAdmin && (
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setEditing({ id: s.id, values: { ...EMPTY, ...s } })}
                                className="label text-[10px] hover:text-terracotta"
                              >
                                Edit
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ),
        )}

      <Modal open={!!editing} onClose={() => setEditing(null)} label={editing?.id ? "Edit source" : "Add source"}>
        {editing && (
          <SourceForm
            initial={editing.values}
            id={editing.id}
            onSaved={() => {
              setEditing(null);
              load();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function SourceForm({ initial, id, onSaved }: { initial: SourceInput; id: string | null; onSaved: () => void }) {
  const [v, setV] = useState<SourceInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof SourceInput>(k: K, value: SourceInput[K]) => setV((x) => ({ ...x, [k]: value }));

  return (
    <form
      className="space-y-5 p-7"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await listingsApi.saveSource(id, v);
          onSaved();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not save");
          setBusy(false);
        }
      }}
    >
      <div>
        <p className="label text-terracotta">{id ? "Edit source" : "New source"}</p>
        <h2 className="display mt-1 text-2xl">{id ? v.name || "Source" : "Add a source"}</h2>
      </div>
      <TextField label="Name" value={v.name} onChange={(x) => set("name", x ?? "")} />
      <TextField label="Website" value={v.website} onChange={(x) => set("website", x ?? "")} placeholder="https://…" />
      <div className="grid grid-cols-2 gap-4">
        <TextField label="Category" value={v.category} onChange={(x) => set("category", x ?? "")} placeholder="e.g. Trustee" />
        <SelectField label="Role" value={v.role} onChange={(x) => x && set("role", x as SourceInput["role"])} options={SOURCE_ROLE_LABELS} />
        <TextField label="Feeds" value={v.feedsListingType} onChange={(x) => set("feedsListingType", x)} placeholder="e.g. defaulted_auction" />
        <NumberField label="Priority" value={v.priority} onChange={(x) => set("priority", x === null ? null : Math.round(x))} />
      </div>
      <TextArea label="What staff can copy" value={v.notes} onChange={(x) => set("notes", x)} rows={3} />
      {error && <p className="border-l-2 border-terracotta pl-3 text-sm text-terracotta">{error}</p>}
      <button type="submit" disabled={busy} className="btn-accent w-full disabled:opacity-60">
        {busy ? "Saving…" : "Save source"}
      </button>
    </form>
  );
}
