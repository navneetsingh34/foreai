"use client";

import { useCallback, useEffect, useState } from "react";
import { staffApi, type Staff } from "@/lib/api";
import { Plus } from "../ui/Icons";
import { useAdminUser } from "./AdminSession";
import { PanelLoader } from "../ui/PanelLoader";
import { ConfirmDialog } from "./ConfirmDialog";
import { Modal } from "./Modal";
import { BoxInput, Field } from "./FormBits";
import { Select } from "./Select";

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

const ROLE_LABELS: Record<Staff["role"], string> = { editor: "Editor", reviewer: "Reviewer" };
const ROLE_HINTS: Record<Staff["role"], string> = {
  editor: "Adds and edits listings. Can’t publish.",
  reviewer: "Adds, edits and publishes listings (but not ones they created).",
};

export function StaffManager() {
  const user = useAdminUser();
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    staffApi
      .list()
      .then((s) => {
        setStaff(s);
        setLoadError(null);
      })
      .catch((err: Error) => setLoadError(err.message));
  }, []);

  useEffect(() => {
    if (user?.role === "ADMIN") load();
  }, [user, load]);

  if (user?.role !== "ADMIN") {
    return <p className="text-sm text-muted">Only the admin can manage staff.</p>;
  }

  return (
    <div className="max-w-6xl">
      <Modal open={adding} onClose={() => setAdding(false)} locked={creating} label="Add staff">
        <CreateStaffForm
          onBusyChange={setCreating}
          onCreated={(message) => {
            setAdding(false);
            setNotice(message);
            load();
          }}
        />
      </Modal>

      <section className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-4">
          <div className="flex items-baseline gap-4">
            <h2 className="display text-2xl">Team</h2>
            {staff && <span className="label text-[10px] text-muted">{staff.length} staff</span>}
          </div>
          <button type="button" onClick={() => setAdding(true)} className="btn-accent py-2.5">
            <Plus /> Add staff
          </button>
        </div>

        {notice && <p className="mt-4 border-l-2 border-ink pl-3 text-sm">{notice}</p>}
        {loadError && <p className="mt-4 border-l-2 border-terracotta pl-3 text-sm text-terracotta">{loadError}</p>}
        {!staff && !loadError && <PanelLoader />}
        {staff?.length === 0 && (
          <p className="mt-6 text-sm text-muted">No staff yet. Use “Add staff” to create the first account.</p>
        )}

        {staff && staff.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="label border-b border-ink/25 text-[10px] text-muted">
                  <th className="py-3 pr-4 font-semibold">Name</th>
                  <th className="py-3 pr-4 font-semibold">Email</th>
                  <th className="py-3 pr-4 font-semibold">Role</th>
                  <th className="py-3 pr-4 font-semibold">Status</th>
                  <th className="py-3 pr-4 font-semibold">Added</th>
                  <th className="py-3 text-right font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {staff.map((s) => (
                  <tr key={s.id} className="border-b border-ink/15 align-top">
                    <td className="py-3 pr-4">{s.name}</td>
                    <td className="py-3 pr-4 text-muted">{s.email}</td>
                    <td className="py-3 pr-4">
                      <Select
                        variant="compact"
                        className="min-w-28"
                        value={s.role}
                        aria-label={`Role for ${s.name}`}
                        title={ROLE_HINTS[s.role]}
                        options={[
                          { value: "editor", label: "Editor" },
                          { value: "reviewer", label: "Reviewer" },
                        ]}
                        onChange={async (value) => {
                          const role = value as Staff["role"];
                          try {
                            const { staff: updated } = await staffApi.setRole(s.id, role);
                            setStaff((list) => list?.map((x) => (x.id === s.id ? updated : x)) ?? null);
                            setNotice(`${s.name} is now ${role === "reviewer" ? "a reviewer" : "an editor"}.`);
                          } catch (err) {
                            setNotice(err instanceof Error ? err.message : "Could not change the role");
                          }
                        }}
                      />
                    </td>
                    <td className="py-3 pr-4">
                      <span className={`label text-[10px] ${s.verified ? "text-ink" : "text-terracotta"}`}>
                        {s.verified ? "Verified" : "Awaiting first sign-in"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-muted">{dateFmt.format(new Date(s.createdAt))}</td>
                    <td className="py-3">
                      <div className="flex items-start justify-end gap-5">
                        {!s.verified && <ResendInvite staff={s} />}
                        <RemoveStaff
                          staff={s}
                          onRemoved={(emailSent) => {
                            setStaff((list) => list?.filter((x) => x.id !== s.id) ?? null);
                            setNotice(
                              emailSent
                                ? `${s.name} was removed and notified by email.`
                                : `${s.name} was removed, but the notification email failed.`,
                            );
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function RemoveStaff({ staff, onRemoved }: { staff: Staff; onRemoved: (emailSent: boolean) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const { emailSent } = await staffApi.remove(staff.id);
      setConfirming(false);
      onRemoved(emailSent);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove");
      setConfirming(false);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <ConfirmDialog
        open={confirming}
        kicker="Remove staff"
        title={`Remove ${staff.name}?`}
        confirmLabel="Remove"
        busy={busy}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      >
        Their account is deleted and they&apos;re signed out immediately. We&apos;ll email{" "}
        <span className="text-ink">{staff.email}</span> to let them know. This can&apos;t be undone.
      </ConfirmDialog>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={busy}
        className="label whitespace-nowrap text-[10px] text-terracotta hover:text-terracotta-dark disabled:opacity-50"
      >
        Remove
      </button>
      {error && <span className="max-w-[220px] break-words text-xs text-terracotta">{error}</span>}
    </div>
  );
}

function ResendInvite({ staff }: { staff: Staff }) {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setState("busy");
    setError(null);
    try {
      await staffApi.resendInvite(staff.id);
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend");
      setState("idle");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <ConfirmDialog
        open={confirming}
        kicker="Resend invite"
        title={`Send ${staff.name} new login details?`}
        confirmLabel="Send invite"
        busy={state === "busy"}
        onConfirm={send}
        onCancel={() => setConfirming(false)}
      >
        Their current password will stop working. A fresh one will be emailed to{" "}
        <span className="text-ink">{staff.email}</span>
      </ConfirmDialog>
      {state === "sent" ? (
        <span className="label whitespace-nowrap text-[10px] text-muted">Invite sent ✓</span>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={state === "busy"}
          className="label whitespace-nowrap text-[10px] text-ink underline decoration-terracotta underline-offset-4 hover:text-terracotta disabled:opacity-50"
        >
          {state === "busy" ? "Sending…" : "Resend invite"}
        </button>
      )}
      {error && <span className="max-w-[220px] break-words text-xs text-terracotta">{error}</span>}
    </div>
  );
}

function CreateStaffForm({
  onCreated,
  onBusyChange,
}: {
  onCreated: (message: string) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [manual, setManual] = useState(false);
  const [role, setRole] = useState<Staff["role"]>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    onBusyChange(true);
    setError(null);
    try {
      const { staff, emailSent } = await staffApi.create({ name, email, role, ...(manual ? { password } : {}) });
      onCreated(
        emailSent
          ? `${staff.name} was added. Login details sent to ${staff.email}`
          : `${staff.name} was added, but the email to ${staff.email} failed. Use "Resend invite" to try again`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create staff");
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 p-7">
      <div>
        <p className="label text-terracotta">New account</p>
        <h2 className="display mt-1 text-2xl">Add staff</h2>
        <p className="mt-2 text-sm text-muted">
          They&apos;ll get their login details by email and confirm a one-time code on first sign-in.
        </p>
      </div>
      <Field label="Full name">
        <BoxInput required autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Email">
        <BoxInput type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <div>
        <span className="label text-[10px] text-muted">Role</span>
        <div role="radiogroup" aria-label="Role" className="mt-1.5 flex border border-ink">
          {(["editor", "reviewer"] as const).map((r, i) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={role === r}
              onClick={() => setRole(r)}
              className={`flex-1 px-3 py-2.5 text-sm ${i > 0 ? "border-l border-ink" : ""} ${role === r ? "bg-ink text-cream" : "hover:bg-paper"}`}
            >
              {ROLE_LABELS[r]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{ROLE_HINTS[role]}</p>
      </div>
      <div>
        <span className="label text-[10px] text-muted">Password</span>
        <div role="radiogroup" aria-label="Password" className="mt-1.5 flex border border-ink">
          {[
            { value: false, label: "Generate strong" },
            { value: true, label: "Set manually" },
          ].map((o, i) => (
            <button
              key={o.label}
              type="button"
              role="radio"
              aria-checked={manual === o.value}
              onClick={() => setManual(o.value)}
              className={`flex-1 px-3 py-2.5 text-sm ${i > 0 ? "border-l border-ink" : ""} ${
                manual === o.value ? "bg-ink text-cream" : "hover:bg-paper"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        {manual ? (
          <Field label="" hint="At least 8 characters." className="mt-3">
            <BoxInput
              type="text"
              required
              minLength={8}
              maxLength={128}
              autoComplete="off"
              aria-label="Password"
              placeholder="Type a password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        ) : (
          <p className="mt-2 text-xs text-muted">
            A random 16-character password is created and sent only to their inbox.
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="border-l-2 border-terracotta pl-3 text-sm text-terracotta">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-accent w-full disabled:opacity-60">
        <Plus /> {busy ? "Creating…" : "Create staff"}
      </button>
    </form>
  );
}
