"use client";

import { formatDateTime, type Checklist, type ListingDetail } from "@/lib/listings";

/** Sticky sidebar: publish checklist for the chosen listing type (spec 9.2 / section 6) plus actions. */
export function ListingSidebar({
  checklist,
  detail,
  dirty,
  saving,
  canPublish,
  busy,
  onSave,
  onPublish,
  onUnpublish,
  onVerify,
  onJump,
}: {
  checklist: Checklist | null;
  detail: ListingDetail | null;
  dirty: boolean;
  saving: boolean;
  canPublish: boolean;
  busy: boolean;
  onSave: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onVerify: () => void;
  /** Scrolls the form to the field behind a checklist item. */
  onJump: (key: string) => void;
}) {
  const required = checklist?.items.filter((i) => i.level === "required") ?? [];
  const recommended = checklist?.items.filter((i) => i.level === "recommended") ?? [];
  const done = required.filter((i) => i.ok).length;
  const published = detail?.listing.published ?? false;

  return (
    <aside className="space-y-4 xl:sticky xl:top-6">
      <div className="border border-ink bg-cream">
        <div className="border-b border-ink p-4">
          <p className="label text-[10px] text-terracotta">Publish checklist</p>
          <p className="display mt-1 text-2xl">
            {checklist ? (
              <>
                {done} <span className="text-muted">/ {required.length} required</span>
              </>
            ) : (
              "…"
            )}
          </p>
          {checklist && (
            <div className="mt-3 h-1 bg-paper">
              <div className="h-1 bg-terracotta transition-all" style={{ width: `${required.length ? (done / required.length) * 100 : 0}%` }} />
            </div>
          )}
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-4 text-sm">
          {required.map((i) => (
            <Item key={i.key} ok={i.ok} label={i.label} onClick={() => onJump(i.key)} />
          ))}
          {recommended.length > 0 && <li className="label mb-1 mt-4 text-[9px] text-muted">Recommended</li>}
          {recommended.map((i) => (
            <Item key={i.key} ok={i.ok} label={i.label} soft onClick={() => onJump(i.key)} />
          ))}
        </ul>
        {checklist?.warnings.map((w) => (
          <p key={w} className="border-t border-ink/15 bg-paper px-4 py-2 text-xs text-terracotta">
            ⚠ {w}
          </p>
        ))}
        <p className="border-t border-ink/15 px-4 py-2 text-[11px] text-muted">
          Drafts save incomplete. The checklist only applies when publishing.
        </p>
      </div>

      <div className="space-y-2">
        {detail && dirty && (
          <p role="status" className="flex items-center gap-2 border-l-2 border-terracotta bg-paper px-3 py-2 text-xs">
            <span className="h-1.5 w-1.5 shrink-0 bg-terracotta" aria-hidden />
            Unsaved changes. Save before leaving this page.
          </p>
        )}
        <button type="button" onClick={onSave} disabled={saving || (!!detail && !dirty)} className="btn-ink w-full disabled:opacity-50">
          {saving ? "Saving…" : detail ? (dirty ? "Save changes" : "Saved") : "Save draft"}
        </button>

        {detail && canPublish && (
          published ? (
            <button type="button" onClick={onUnpublish} disabled={busy} className="btn-line w-full disabled:opacity-50">
              Unpublish
            </button>
          ) : (
            <button
              type="button"
              onClick={onPublish}
              disabled={busy || dirty || !checklist?.canPublish}
              title={dirty ? "Save your changes first" : !checklist?.canPublish ? "Complete the required items first" : undefined}
              className="btn-accent w-full disabled:opacity-50"
            >
              Publish
            </button>
          )
        )}
        {detail && !canPublish && !published && (
          <p className="text-xs text-muted">Only reviewers and the admin can publish. Save it and a reviewer will take it from here.</p>
        )}
        {detail && (
          <button type="button" onClick={onVerify} disabled={busy || saving} className="w-full border border-ink/30 px-4 py-2.5 text-sm hover:border-ink disabled:opacity-50">
            {dirty ? "Save & mark verified" : "Mark verified"}
          </button>
        )}
      </div>

      {detail && (
        <dl className="space-y-1.5 border-t border-ink/25 pt-3 text-xs">
          <Meta k="Status" v={published ? `Live since ${formatDateTime(detail.listing.publishedAt!)}` : "Draft (not on the site)"} />
          {detail.publishedBy && <Meta k="Published by" v={detail.publishedBy.name} />}
          <Meta k="Captured by" v={`${detail.capturedBy.name} · ${formatDateTime(detail.listing.capturedAt)}`} />
          <Meta k="Last verified" v={formatDateTime(detail.listing.lastVerifiedAt)} />
        </dl>
      )}
    </aside>
  );
}

function Item({ ok, label, soft, onClick }: { ok: boolean; label: string; soft?: boolean; onClick: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        title="Go to this field"
        className="group flex w-full items-start gap-2 py-1 text-left hover:text-terracotta"
      >
      <span
        aria-hidden
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border text-[10px] ${
          ok ? "border-ink bg-ink text-cream" : soft ? "border-ink/30" : "border-terracotta"
        }`}
      >
        {ok ? "✓" : ""}
      </span>
      <span className={`flex-1 ${ok ? "text-muted line-through decoration-ink/30" : soft ? "text-muted" : ""} group-hover:underline group-hover:decoration-terracotta group-hover:underline-offset-4`}>
        {label}
      </span>
      <span aria-hidden className="text-xs text-terracotta opacity-0 transition-opacity group-hover:opacity-100">→</span>
      <span className="sr-only">{ok ? "done" : "missing"}, go to field</span>
      </button>
    </li>
  );
}

function Meta({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-2">
      <dt className="w-24 shrink-0 text-muted">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
