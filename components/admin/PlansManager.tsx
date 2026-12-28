"use client";

import { useCallback, useEffect, useState } from "react";
import { plansApi, type Plan, type PlanInterval, type PlanStatus } from "@/lib/api";
import { Plus } from "../ui/Icons";
import { useAdminUser } from "./AdminSession";
import { PanelLoader } from "../ui/PanelLoader";
import { ConfirmDialog } from "./ConfirmDialog";
import { Modal } from "./Modal";
import { BoxInput, Field } from "./FormBits";
import { Select } from "./Select";

const INTERVAL_LABELS: Record<PlanInterval, string> = {
  month: "Monthly",
  quarter: "Quarterly",
  year: "Yearly",
  one_time: "One-time",
};
const INTERVAL_SUFFIX: Record<PlanInterval, string> = { month: "/ month", quarter: "/ quarter", year: "/ year", one_time: "once" };
const STATUS_LABELS: Record<PlanStatus, string> = { draft: "Draft", active: "Live", archived: "Archived" };
const STATUS_HINTS: Record<PlanStatus, string> = {
  draft: "Not shown on the website yet.",
  active: "Visible on the public website.",
  archived: "Hidden from new customers.",
};

function formatPrice(plan: Pick<Plan, "priceAmount" | "currency">) {
  if (plan.priceAmount === 0) return "Free";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: plan.currency, maximumFractionDigits: 2 }).format(
      plan.priceAmount / 100,
    );
  } catch {
    return `${plan.currency} ${(plan.priceAmount / 100).toFixed(2)}`;
  }
}

export function PlansManager() {
  const user = useAdminUser();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** `null` = closed, `"new"` = creating, otherwise the plan being edited. */
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    plansApi
      .list()
      .then((p) => {
        setPlans(p);
        setLoadError(null);
      })
      .catch((err: Error) => setLoadError(err.message));
  }, []);

  useEffect(() => {
    if (user?.role === "ADMIN") load();
  }, [user, load]);

  if (user?.role !== "ADMIN") {
    return <p className="text-sm text-muted">Only the admin can manage plans.</p>;
  }

  return (
    <div className="max-w-6xl">
      <Modal open={editing !== null} onClose={() => setEditing(null)} locked={saving} label="Plan">
        {editing !== null && (
          <PlanForm
            plan={editing === "new" ? null : editing}
            onBusyChange={setSaving}
            onSaved={(plan, created) => {
              setEditing(null);
              setNotice(created ? `“${plan.name}” was created as a ${STATUS_LABELS[plan.status].toLowerCase()}.` : `“${plan.name}” was updated.`);
              load();
            }}
          />
        )}
      </Modal>

      <section className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-4">
          <div className="flex items-baseline gap-4">
            <h2 className="display text-2xl">Subscription plans</h2>
            {plans && (
              <span className="label text-[10px] text-muted">
                {plans.filter((p) => p.status === "active").length} live · {plans.length} total
              </span>
            )}
          </div>
          <button type="button" onClick={() => setEditing("new")} className="btn-accent py-2.5">
            <Plus /> New plan
          </button>
        </div>

        {notice && <p className="mt-4 border-l-2 border-ink pl-3 text-sm">{notice}</p>}
        {loadError && <p className="mt-4 border-l-2 border-terracotta pl-3 text-sm text-terracotta">{loadError}</p>}
        {!plans && !loadError && <PanelLoader />}
        {plans?.length === 0 && (
          <p className="mt-6 text-sm text-muted">No plans yet. Use “New plan” to create the first one. Only live plans appear on the website.</p>
        )}

        {plans && plans.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="label border-b border-ink/25 text-[10px] text-muted">
                  <th className="py-3 pr-4 font-semibold">Order</th>
                  <th className="py-3 pr-4 font-semibold">Plan</th>
                  <th className="py-3 pr-4 font-semibold">Price</th>
                  <th className="py-3 pr-4 font-semibold">Trial</th>
                  <th className="py-3 pr-4 font-semibold">AI usage</th>
                  <th className="py-3 pr-4 font-semibold">Features</th>
                  <th className="py-3 pr-4 font-semibold">Status</th>
                  <th className="py-3 text-right font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.id} className="border-b border-ink/15 align-top">
                    <td className="py-3 pr-4 text-muted">{p.sortOrder}</td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{p.name}</span>
                        {p.badge && <span className="label bg-terracotta px-1.5 py-0.5 text-[9px] text-cream">{p.badge}</span>}
                      </div>
                      <div className="text-xs text-muted">/{p.slug}</div>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      {formatPrice(p)} <span className="text-xs text-muted">{p.priceAmount > 0 && INTERVAL_SUFFIX[p.interval]}</span>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-muted">{p.trialDays ? `${p.trialDays} days` : "—"}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-muted">
                      <div>{p.aiMessagesPerMonth === null ? "Unlimited messages" : `${p.aiMessagesPerMonth.toLocaleString("en-US")} messages`}</div>
                      <div className="text-xs">{p.aiTokensPerMonth === null ? "Unlimited tokens" : `${p.aiTokensPerMonth.toLocaleString("en-US")} tokens`}</div>
                    </td>
                    <td className="py-3 pr-4 text-muted">{p.features.length}</td>
                    <td className="py-3 pr-4">
                      <StatusSelect
                        plan={p}
                        onChanged={(updated) => {
                          setPlans((list) => list?.map((x) => (x.id === updated.id ? updated : x)) ?? null);
                          setNotice(`“${updated.name}” is now ${STATUS_LABELS[updated.status].toLowerCase()}.`);
                        }}
                        onError={setNotice}
                      />
                    </td>
                    <td className="py-3">
                      <div className="flex items-start justify-end gap-5">
                        <button
                          type="button"
                          onClick={() => setEditing(p)}
                          className="label whitespace-nowrap text-[10px] text-ink underline decoration-terracotta underline-offset-4 hover:text-terracotta"
                        >
                          Edit
                        </button>
                        <DeletePlan
                          plan={p}
                          onDeleted={() => {
                            setPlans((list) => list?.filter((x) => x.id !== p.id) ?? null);
                            setNotice(`“${p.name}” was deleted.`);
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

function StatusSelect({
  plan,
  onChanged,
  onError,
}: {
  plan: Plan;
  onChanged: (plan: Plan) => void;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Select
      variant="compact"
      value={plan.status}
      disabled={busy}
      aria-label={`Status for ${plan.name}`}
      title={STATUS_HINTS[plan.status]}
      options={(Object.keys(STATUS_LABELS) as PlanStatus[]).map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
      onChange={async (status) => {
        setBusy(true);
        try {
          onChanged(await plansApi.update(plan.id, { status: status as PlanStatus }));
        } catch (err) {
          onError(err instanceof Error ? err.message : "Could not change the status");
        } finally {
          setBusy(false);
        }
      }}
      className={`min-w-28 ${plan.status === "active" ? "text-ink" : "text-muted"}`}
    />
  );
}

function DeletePlan({ plan, onDeleted }: { plan: Plan; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await plansApi.remove(plan.id);
      setConfirming(false);
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
      setConfirming(false);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <ConfirmDialog
        open={confirming}
        kicker="Delete plan"
        title={`Delete “${plan.name}”?`}
        confirmLabel="Delete"
        busy={busy}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      >
        The plan is removed for good. If you only want to hide it from the website, set it to Archived instead.
      </ConfirmDialog>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={busy}
        className="label whitespace-nowrap text-[10px] text-terracotta hover:text-terracotta-dark disabled:opacity-50"
      >
        Delete
      </button>
      {error && <span className="max-w-[220px] break-words text-xs text-terracotta">{error}</span>}
    </div>
  );
}

function PlanForm({
  plan,
  onSaved,
  onBusyChange,
}: {
  plan: Plan | null;
  onSaved: (plan: Plan, created: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [name, setName] = useState(plan?.name ?? "");
  const [slug, setSlug] = useState(plan?.slug ?? "");
  const [tagline, setTagline] = useState(plan?.tagline ?? "");
  const [price, setPrice] = useState(plan ? String(plan.priceAmount / 100) : "");
  const [currency, setCurrency] = useState(plan?.currency ?? "USD");
  const [interval, setInterval] = useState<PlanInterval>(plan?.interval ?? "month");
  const [trialDays, setTrialDays] = useState(String(plan?.trialDays ?? 0));
  const [aiMessages, setAiMessages] = useState(plan?.aiMessagesPerMonth == null ? "" : String(plan.aiMessagesPerMonth));
  const [aiTokens, setAiTokens] = useState(plan?.aiTokensPerMonth == null ? "" : String(plan.aiTokensPerMonth));
  const [features, setFeatures] = useState((plan?.features ?? []).join("\n"));
  const [badge, setBadge] = useState(plan?.badge ?? "");
  const [ctaLabel, setCtaLabel] = useState(plan?.ctaLabel ?? "");
  const [status, setStatus] = useState<PlanStatus>(plan?.status ?? "draft");
  const [sortOrder, setSortOrder] = useState(String(plan?.sortOrder ?? 0));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    onBusyChange(true);
    setError(null);
    try {
      const input = {
        name,
        ...(slug.trim() ? { slug } : {}),
        tagline,
        priceAmount: Math.round(Number(price) * 100),
        currency,
        interval,
        trialDays: Number(trialDays) || 0,
        aiTokensPerMonth: aiTokens.trim() === "" ? null : Math.max(0, Math.floor(Number(aiTokens)) || 0),
        aiMessagesPerMonth: aiMessages.trim() === "" ? null : Math.max(0, Math.floor(Number(aiMessages)) || 0),
        features: features.split("\n").map((f) => f.trim()).filter(Boolean),
        badge,
        ctaLabel,
        status,
        sortOrder: Number(sortOrder) || 0,
      };
      const saved = plan ? await plansApi.update(plan.id, input) : await plansApi.create(input);
      onSaved(saved, !plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the plan");
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-h-[85vh] space-y-5 overflow-y-auto p-7">
      <div>
        <p className="label text-terracotta">{plan ? "Edit plan" : "New plan"}</p>
        <h2 className="display mt-1 text-2xl">{plan ? plan.name : "Create a plan"}</h2>
        <p className="mt-2 text-sm text-muted">Only plans set to Live appear on the public website.</p>
      </div>

      <Field label="Plan name">
        <BoxInput required autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="URL slug" hint="Leave blank to build it from the name. Lowercase letters, numbers and hyphens.">
        <BoxInput maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} />
      </Field>
      <Field label="Tagline">
        <BoxInput maxLength={160} value={tagline} onChange={(e) => setTagline(e.target.value)} />
      </Field>

      <div className="grid grid-cols-[1fr_96px] gap-3">
        <Field label="Price" hint="Enter 0 for a free plan.">
          <BoxInput type="number" required min={0} step="0.01" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Field label="Currency">
          <BoxInput required maxLength={3} minLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
        </Field>
      </div>

      <div>
        <span className="label text-[10px] text-muted">Billing</span>
        <div role="radiogroup" aria-label="Billing interval" className="mt-1.5 grid grid-cols-4 border border-ink">
          {(Object.keys(INTERVAL_LABELS) as PlanInterval[]).map((i, idx) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={interval === i}
              onClick={() => setInterval(i)}
              className={`px-2 py-2.5 text-sm ${idx > 0 ? "border-l border-ink" : ""} ${interval === i ? "bg-ink text-cream" : "hover:bg-paper"}`}
            >
              {INTERVAL_LABELS[i]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Free trial (days)">
          <BoxInput type="number" min={0} max={365} step={1} value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
        </Field>
        <Field label="Display order" hint="Lowest shows first.">
          <BoxInput type="number" min={0} max={10000} step={1} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
        </Field>
      </div>

      <fieldset className="border border-ink/20 p-3">
        <legend className="label px-1 text-[10px] text-muted">AI usage included per billing period</legend>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Messages">
            <BoxInput type="number" min={0} max={10000000} step={1} placeholder="Unlimited" value={aiMessages} onChange={(e) => setAiMessages(e.target.value)} />
          </Field>
          <Field label="Tokens" hint="Words the AI reads and writes, about 750 per 1,000.">
            <BoxInput type="number" min={0} max={2000000000} step={1000} placeholder="Unlimited" value={aiTokens} onChange={(e) => setAiTokens(e.target.value)} />
          </Field>
        </div>
        <p className="mt-2 text-xs text-muted">Leave a box blank for no limit. When either limit is reached, the customer is asked to upgrade.</p>
      </fieldset>

      <label className="block">
        <span className="label text-[10px] text-muted">Features</span>
        <textarea
          rows={6}
          value={features}
          onChange={(e) => setFeatures(e.target.value)}
          placeholder={"One per line, e.g.\nUnlimited saved searches\nEmail alerts"}
          className="mt-1.5 w-full rounded-none border border-ink/40 bg-cream px-3 py-2.5 text-[15px] placeholder:text-muted/70 focus:border-terracotta focus:outline-none"
        />
        <span className="mt-1 block text-xs text-muted">Up to 30 lines, 120 characters each.</span>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Ribbon" hint="e.g. Most popular">
          <BoxInput maxLength={30} value={badge} onChange={(e) => setBadge(e.target.value)} />
        </Field>
        <Field label="Button text" hint="e.g. Start free trial">
          <BoxInput maxLength={30} value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} />
        </Field>
      </div>

      <div>
        <span className="label text-[10px] text-muted">Status</span>
        <div role="radiogroup" aria-label="Status" className="mt-1.5 flex border border-ink">
          {(Object.keys(STATUS_LABELS) as PlanStatus[]).map((s, idx) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={status === s}
              onClick={() => setStatus(s)}
              className={`flex-1 px-3 py-2.5 text-sm ${idx > 0 ? "border-l border-ink" : ""} ${status === s ? "bg-ink text-cream" : "hover:bg-paper"}`}
            >
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{STATUS_HINTS[status]}</p>
      </div>

      {error && (
        <p role="alert" className="border-l-2 border-terracotta pl-3 text-sm text-terracotta">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-accent w-full disabled:opacity-60">
        {busy ? "Saving…" : plan ? "Save changes" : "Create plan"}
      </button>
    </form>
  );
}
