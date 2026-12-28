"use client";

import { useCallback, useEffect, useState } from "react";
import {
  usersApi,
  type Customer,
  type CustomerEvent,
  type CustomerAiUsage,
  type CustomerSubscription,
  type CustomerList,
  type CustomerQuery,
  type UserStatus,
} from "@/lib/api";
import { Search } from "../ui/Icons";
import { useAdminUser } from "./AdminSession";
import { PanelLoader } from "../ui/PanelLoader";
import { ConfirmDialog } from "./ConfirmDialog";
import { Modal } from "./Modal";
import { BoxInput, Field } from "./FormBits";
import { Select } from "./Select";

const dateFmt = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const fmtDate = (v: string | null) => (v ? dateFmt.format(new Date(v)) : "—");
const fmtDateTime = (v: string | null) => (v ? dateTimeFmt.format(new Date(v)) : "—");

const STATUS_LABELS: Record<UserStatus, string> = { active: "Active", unverified: "Unverified", suspended: "Suspended" };
const TABS: { key: UserStatus | undefined; label: string; count: keyof CustomerList["counts"] }[] = [
  { key: undefined, label: "All", count: "total" },
  { key: "active", label: "Active", count: "active" },
  { key: "unverified", label: "Unverified", count: "unverified" },
  { key: "suspended", label: "Suspended", count: "suspended" },
];
const ACTION_LABELS: Record<string, string> = {
  update: "Details edited",
  suspend: "Suspended",
  reactivate: "Reactivated",
  verify_email: "Email confirmed by admin",
  send_reset: "Password reset email sent",
  delete: "Removed",
};

function StatusBadge({ status }: { status: UserStatus }) {
  const tone =
    status === "suspended" ? "bg-terracotta text-cream" : status === "unverified" ? "border border-ink/40 text-muted" : "bg-ink text-cream";
  return <span className={`label inline-block px-1.5 py-0.5 text-[9px] ${tone}`}>{STATUS_LABELS[status]}</span>;
}

const signInMethods = (u: Pick<Customer, "hasPassword" | "hasGoogle">) =>
  [u.hasPassword && "Email", u.hasGoogle && "Google"].filter(Boolean).join(" + ") || "—";

export function UsersManager() {
  const admin = useAdminUser();
  const [query, setQuery] = useState<CustomerQuery>({ sort: "newest", page: 1 });
  const [search, setSearch] = useState("");
  const [data, setData] = useState<CustomerList | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(() => {
    usersApi
      .list(query)
      .then((d) => {
        setData(d);
        setLoadError(null);
      })
      .catch((err: Error) => setLoadError(err.message));
  }, [query]);

  useEffect(() => {
    if (admin?.role === "ADMIN") load();
  }, [admin, load]);

  // Search as you type, without a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => setQuery((q) => (q.q === (search.trim() || undefined) ? q : { ...q, q: search.trim() || undefined, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [search]);

  if (admin?.role !== "ADMIN") {
    return <p className="text-sm text-muted">Only the admin can manage users.</p>;
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="max-w-6xl">
      <Modal open={openId !== null} onClose={() => setOpenId(null)} label="User details" wide>
        {openId && (
          <UserDetail
            id={openId}
            onChanged={load}
            onNotice={setNotice}
            onRemoved={() => {
              setOpenId(null);
              load();
            }}
          />
        )}
      </Modal>

      <section className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-4">
          <div className="flex items-baseline gap-4">
            <h2 className="display text-2xl">Customers</h2>
            {data && <span className="label text-[10px] text-muted">{data.counts.total} registered</span>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative">
              <span className="sr-only">Search users</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email"
                className="w-64 rounded-none border border-ink/40 bg-cream py-2.5 pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-terracotta focus:outline-none"
              />
            </label>
            <Select
              aria-label="Sort users"
              variant="toolbar"
              className="min-w-40"
              value={query.sort ?? "newest"}
              onChange={(v) => setQuery((q) => ({ ...q, sort: v as CustomerQuery["sort"], page: 1 }))}
              options={[
                { value: "newest", label: "Newest first" },
                { value: "last_login", label: "Recently active" },
                { value: "name", label: "Name A–Z" },
              ]}
            />
          </div>
        </div>

        <div role="tablist" aria-label="Filter by status" className="flex flex-wrap gap-x-6 border-b border-ink/20">
          {TABS.map((t) => {
            const active = query.status === t.key;
            return (
              <button
                key={t.label}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setQuery((q) => ({ ...q, status: t.key, page: 1 }))}
                className={`-mb-px border-b-2 py-3 text-sm ${active ? "border-terracotta text-ink" : "border-transparent text-muted hover:text-ink"}`}
              >
                {t.label} <span className="label text-[10px] text-muted">{data?.counts[t.count] ?? "·"}</span>
              </button>
            );
          })}
        </div>

        {notice && <p className="mt-4 border-l-2 border-ink pl-3 text-sm">{notice}</p>}
        {loadError && <p className="mt-4 border-l-2 border-terracotta pl-3 text-sm text-terracotta">{loadError}</p>}
        {!data && !loadError && <PanelLoader />}
        {data?.users.length === 0 && (
          <p className="mt-6 text-sm text-muted">
            {query.q || query.status ? "No users match those filters." : "No customers yet. They appear here when someone signs up on the website."}
          </p>
        )}

        {data && data.users.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="label border-b border-ink/25 text-[10px] text-muted">
                    <th className="py-3 pr-4 font-semibold">User</th>
                    <th className="py-3 pr-4 font-semibold">Signs in with</th>
                    <th className="py-3 pr-4 font-semibold">Status</th>
                    <th className="py-3 pr-4 font-semibold">Joined</th>
                    <th className="py-3 pr-4 font-semibold">Last sign-in</th>
                    <th className="py-3 text-right font-semibold">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((u) => (
                    <tr key={u.id} className="border-b border-ink/15 align-top">
                      <td className="py-3 pr-4">
                        <div>{u.name}</div>
                        <div className="text-xs text-muted">{u.email}</div>
                      </td>
                      <td className="py-3 pr-4 text-muted">{signInMethods(u)}</td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={u.status} />
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4 text-muted">{fmtDate(u.createdAt)}</td>
                      <td className="whitespace-nowrap py-3 pr-4 text-muted">{fmtDate(u.lastLoginAt)}</td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setOpenId(u.id)}
                          className="label whitespace-nowrap text-[10px] text-ink underline decoration-terracotta underline-offset-4 hover:text-terracotta"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pages > 1 && (
              <div className="mt-5 flex items-center justify-between text-sm">
                <span className="label text-[10px] text-muted">
                  Page {data.page} of {pages} · {data.total} users
                </span>
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={data.page <= 1}
                    onClick={() => setQuery((q) => ({ ...q, page: (q.page ?? 1) - 1 }))}
                    className="btn-line py-2 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={data.page >= pages}
                    onClick={() => setQuery((q) => ({ ...q, page: (q.page ?? 1) + 1 }))}
                    className="btn-line py-2 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

type Confirm = "reactivate" | "verify" | "reset" | "remove" | null;

function UserDetail({
  id,
  onChanged,
  onNotice,
  onRemoved,
}: {
  id: string;
  onChanged: () => void;
  onNotice: (message: string) => void;
  onRemoved: () => void;
}) {
  const [user, setUser] = useState<Customer | null>(null);
  const [history, setHistory] = useState<CustomerEvent[]>([]);
  const [subscriptions, setSubscriptions] = useState<CustomerSubscription[]>([]);
  const [aiUsage, setAiUsage] = useState<CustomerAiUsage | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [suspending, setSuspending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    usersApi
      .get(id)
      .then((r) => {
        setUser(r.user);
        setHistory(r.history);
        setSubscriptions(r.subscriptions);
        setAiUsage(r.aiUsage);
        setLoadError(null);
      })
      .catch((err: Error) => setLoadError(err.message));
  }, [id]);

  useEffect(load, [load]);

  /** Runs one action; on success refreshes this card and the list behind it. */
  async function act(run: () => Promise<string>) {
    setBusy(true);
    setError(null);
    try {
      onNotice(await run());
      load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  if (loadError) return <p className="p-7 text-sm text-terracotta">{loadError}</p>;
  if (!user) return <div className="p-7"><PanelLoader /></div>;

  const suspended = user.status === "suspended";

  return (
    <div className="max-h-[88vh] space-y-7 overflow-y-auto p-7">
      <ConfirmDialog
        open={confirm !== null}
        kicker={confirm === "remove" ? "Remove user" : "Please confirm"}
        title={
          confirm === "reactivate"
            ? `Reactivate ${user.name}?`
            : confirm === "verify"
              ? "Mark this email as confirmed?"
              : confirm === "reset"
                ? `Email ${user.name} a reset link?`
                : `Remove ${user.name}?`
        }
        confirmLabel={confirm === "remove" ? "Remove" : confirm === "reactivate" ? "Reactivate" : "Confirm"}
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === "reactivate")
            act(async () => {
              const r = await usersApi.reactivate(id);
              return r.emailSent ? `${user.name} is active again and was emailed.` : `${user.name} is active again, but the email failed to send.`;
            });
          else if (confirm === "verify")
            act(async () => {
              await usersApi.verifyEmail(id);
              return `${user.name}’s email is now confirmed.`;
            });
          else if (confirm === "reset")
            act(async () => {
              const r = await usersApi.sendReset(id);
              return r.emailSent ? `Password reset email sent to ${user.email}.` : "The reset email failed to send.";
            });
          else if (confirm === "remove")
            act(async () => {
              await usersApi.remove(id);
              onRemoved();
              return `${user.name} was removed.`;
            });
        }}
      >
        {confirm === "reactivate" && <>They&apos;ll be able to sign in again, and we&apos;ll email them to say so.</>}
        {confirm === "verify" && <>Only do this if you&apos;re sure the address <span className="text-ink">{user.email}</span> belongs to them. They&apos;ll be able to sign in.</>}
        {confirm === "reset" && <>We&apos;ll email <span className="text-ink">{user.email}</span> a link. They choose their own new password; you never see it.</>}
        {confirm === "remove" && (
          <>
            The account is removed, they&apos;re signed out, and <span className="text-ink">{user.email}</span> becomes free to register again.
            The record is kept in the audit trail. This can&apos;t be undone.
          </>
        )}
      </ConfirmDialog>

      <Modal open={suspending} onClose={() => setSuspending(false)} locked={busy} label="Suspend user">
        <SuspendForm
          name={user.name}
          busy={busy}
          onCancel={() => setSuspending(false)}
          onSubmit={(reason, notify) =>
            act(async () => {
              const r = await usersApi.suspend(id, { reason, notify });
              setSuspending(false);
              return r.emailSent === false
                ? `${user.name} was suspended, but the email failed to send.`
                : `${user.name} was suspended and signed out${r.emailSent ? " and emailed" : ""}.`;
            })
          }
        />
      </Modal>

      <header className="pr-10">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="display text-3xl">{user.name}</h2>
          <StatusBadge status={user.status} />
        </div>
        <p className="mt-1 text-sm text-muted">{user.email}</p>
      </header>

      {suspended && (
        <div className="border-l-2 border-terracotta bg-paper p-4 text-sm">
          <p className="label text-[10px] text-terracotta">Suspended {fmtDateTime(user.suspendedAt)}</p>
          <p className="mt-1">{user.suspendedReason}</p>
          {user.suspendedBy && <p className="mt-1 text-xs text-muted">By {user.suspendedBy.name}</p>}
        </div>
      )}

      <EditDetails user={user} onSaved={(u, message) => { setUser(u); onNotice(message); load(); onChanged(); }} />

      <dl className="grid grid-cols-2 gap-x-6 border-t border-ink/20 text-sm">
        {[
          ["Joined", fmtDateTime(user.createdAt)],
          ["Last sign-in", user.lastLoginAt ? fmtDateTime(user.lastLoginAt) : "Never"],
          ["Signs in with", signInMethods(user)],
          ["Email confirmed", user.verified ? "Yes" : "No"],
        ].map(([k, v]) => (
          <div key={k} className="border-b border-ink/15 py-3">
            <dt className="label text-[10px] text-muted">{k}</dt>
            <dd className="mt-0.5">{v}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h3 className="label text-[10px] text-muted">Subscription</h3>
        {subscriptions.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No plan purchased yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-ink/10 border border-ink/15">
            {subscriptions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2.5 text-sm">
                <span>
                  <span className="font-medium">{s.planName}</span>{" "}
                  <span className="text-muted">
                    {new Intl.NumberFormat("en-US", { style: "currency", currency: s.currency }).format(s.priceAmount / 100)}
                    {s.interval === "one_time" ? " once" : ` / ${s.interval === "quarter" ? "quarter" : s.interval}`}
                  </span>
                </span>
                <span className="text-xs text-muted">
                  <span className="label mr-2 text-[10px] text-ink">{s.status.replace("_", " ")}</span>
                  {s.currentPeriodEnd &&
                    `${s.cancelAtPeriodEnd ? "ends" : s.recurring ? "renews" : "until"} ${new Date(s.currentPeriodEnd).toLocaleDateString("en-US", { dateStyle: "medium" })}`}
                </span>
              </li>
            ))}
          </ul>
        )}
        {aiUsage && (
          <p className="mt-3 text-sm">
            <span className="label mr-2 text-[10px] text-muted">AI messages</span>
            <span className="font-medium">
              {aiUsage.used}
              {aiUsage.limit === null ? " used · unlimited" : ` of ${aiUsage.limit} used`}
            </span>
            <span className="text-muted">
              {" "}
              · {aiUsage.tokensUsed.toLocaleString("en-US")}
              {aiUsage.tokenLimit === null ? " tokens" : ` of ${aiUsage.tokenLimit.toLocaleString("en-US")} tokens`}
            </span>
            <span className="text-muted">
              {" "}
              · {aiUsage.plan ?? "free allowance"}, resets {new Date(aiUsage.periodEnd).toLocaleDateString("en-US", { dateStyle: "medium" })}
            </span>
          </p>
        )}
      </section>

      <section>
        <h3 className="label text-[10px] text-muted">Actions</h3>
        <div className="mt-3 flex flex-wrap gap-3">
          {suspended ? (
            <button type="button" disabled={busy} onClick={() => setConfirm("reactivate")} className="btn-ink py-2.5 disabled:opacity-60">
              Reactivate
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={() => setSuspending(true)} className="btn-accent py-2.5 disabled:opacity-60">
              Suspend
            </button>
          )}
          {!user.verified && (
            <button type="button" disabled={busy} onClick={() => setConfirm("verify")} className="btn-line py-2.5 disabled:opacity-60">
              Mark email confirmed
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => setConfirm("reset")} className="btn-line py-2.5 disabled:opacity-60">
            Send password reset
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirm("remove")}
            className="label ml-auto self-center text-[10px] text-terracotta hover:text-terracotta-dark disabled:opacity-50"
          >
            Remove user
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-3 border-l-2 border-terracotta pl-3 text-sm text-terracotta">
            {error}
          </p>
        )}
      </section>

      <section>
        <h3 className="label text-[10px] text-muted">Activity</h3>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No admin changes yet.</p>
        ) : (
          <ul className="mt-2">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-ink/15 py-2.5 text-sm">
                <span>
                  {ACTION_LABELS[h.action] ?? h.action}
                  {h.detail && <span className="text-muted"> · {h.detail}</span>}
                </span>
                <span className="text-xs text-muted">
                  {h.by} · {fmtDateTime(h.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function EditDetails({ user, onSaved }: { user: Customer; onSaved: (user: Customer, message: string) => void }) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep the fields in step when the card reloads after another action.
  useEffect(() => {
    setName(user.name);
    setEmail(user.email);
  }, [user.name, user.email]);

  const changed = name.trim() !== user.name || email.trim().toLowerCase() !== user.email;
  const emailChanging = email.trim().toLowerCase() !== user.email;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await usersApi.update(user.id, {
        ...(name.trim() !== user.name ? { name } : {}),
        ...(emailChanging ? { email } : {}),
      });
      onSaved(
        r.user,
        r.emailChanged ? `${r.user.name}’s details were saved. They must confirm the new email next time they sign in.` : `${r.user.name}’s details were saved.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name">
          <BoxInput required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Email">
          <BoxInput type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
      </div>
      {emailChanging && (
        <p className="border-l-2 border-ink pl-3 text-xs text-muted">
          Changing the email signs them out, unlinks Google if connected, and asks them to confirm the new address.
        </p>
      )}
      {error && (
        <p role="alert" className="border-l-2 border-terracotta pl-3 text-sm text-terracotta">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy || !changed} className="btn-ink py-2.5 disabled:opacity-50">
        {busy ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

function SuspendForm({
  name,
  busy,
  onSubmit,
  onCancel,
}: {
  name: string;
  busy: boolean;
  onSubmit: (reason: string, notify: boolean) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  const [notify, setNotify] = useState(false);

  return (
    <form
      className="space-y-5 p-7"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(reason.trim(), notify);
      }}
    >
      <div>
        <p className="label text-terracotta">Suspend</p>
        <h2 className="display mt-1 text-2xl">Suspend {name}?</h2>
        <p className="mt-2 text-sm text-muted">They&apos;re signed out straight away and can&apos;t sign in until you reactivate them.</p>
      </div>
      <label className="block">
        <span className="label text-[10px] text-muted">Reason</span>
        <textarea
          required
          autoFocus
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Recorded in the activity log. If you email them, they'll see it too."
          className="mt-1.5 w-full rounded-none border border-ink/40 bg-cream px-3 py-2.5 text-[15px] placeholder:text-muted/70 focus:border-terracotta focus:outline-none"
        />
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="mt-1 h-4 w-4 accent-terracotta" />
        <span>
          Email them about the suspension
          <span className="block text-xs text-muted">Includes the reason above.</span>
        </span>
      </label>
      <div className="flex gap-3">
        <button type="submit" disabled={busy || !reason.trim()} className="btn-accent flex-1 disabled:opacity-60">
          {busy ? "Suspending…" : "Suspend user"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="btn-line disabled:opacity-60">
          Cancel
        </button>
      </div>
    </form>
  );
}
