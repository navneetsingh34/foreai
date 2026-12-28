"use client";

import { useCallback, useEffect, useState } from "react";
import { usageApi, type UsageOverview } from "@/lib/api";
import { useAdminUser } from "./AdminSession";
import { PanelLoader } from "../ui/PanelLoader";
import { BoxInput, Field } from "./FormBits";

const n = (v: number) => v.toLocaleString("en-US");
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

/** AI usage across all customers: totals, heaviest users, the message log, and the free allowance. */
export function UsageManager() {
  const user = useAdminUser();
  const [data, setData] = useState<UsageOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    usageApi
      .overview()
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  if (user?.role !== "ADMIN") return <p className="text-sm text-muted">Only the admin can see AI usage.</p>;
  if (error) return <p className="border-l-2 border-terracotta pl-3 text-sm text-terracotta">{error}</p>;
  if (!data) return <PanelLoader />;

  const monthName = new Date(data.month.since).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="max-w-6xl space-y-12">
      <section>
        <h2 className="display border-b border-ink pb-4 text-2xl">
          {monthName} <span className="label ml-2 text-[10px] text-muted">usage so far</span>
        </h2>
        <dl className="mt-6 grid grid-cols-2 gap-px border border-ink/20 bg-ink/20 md:grid-cols-4">
          {[
            ["Messages", n(data.month.messages)],
            ["Tokens", n(data.month.tokens)],
            ["Customers using AI", n(data.month.activeUsers)],
            ["Messages, all time", n(data.allTime.messages)],
          ].map(([label, value]) => (
            <div key={label} className="bg-cream p-4">
              <dt className="label text-[10px] text-muted">{label}</dt>
              <dd className="display mt-1 text-3xl">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <FreeAllowance free={data.free} onSaved={load} />

      <section>
        <h2 className="display border-b border-ink pb-4 text-2xl">Heaviest users this month</h2>
        {data.topUsers.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No AI messages this month yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="label border-b border-ink/25 text-[10px] text-muted">
                  <th className="py-3 pr-4 font-semibold">Customer</th>
                  <th className="py-3 pr-4 text-right font-semibold">Messages</th>
                  <th className="py-3 text-right font-semibold">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {data.topUsers.map((u) => (
                  <tr key={u.userId} className="border-b border-ink/15">
                    <td className="py-3 pr-4">
                      <div>{u.name}</div>
                      <div className="text-xs text-muted">{u.email}</div>
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums">{n(u.messages)}</td>
                    <td className="py-3 text-right tabular-nums text-muted">{n(u.tokens)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="display border-b border-ink pb-4 text-2xl">
          Message log <span className="label ml-2 text-[10px] text-muted">latest 50</span>
        </h2>
        {data.recent.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Nothing recorded yet. Every AI message a customer sends is logged here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="label border-b border-ink/25 text-[10px] text-muted">
                  <th className="py-3 pr-4 font-semibold">When</th>
                  <th className="py-3 pr-4 font-semibold">Customer</th>
                  <th className="py-3 pr-4 font-semibold">Plan</th>
                  <th className="py-3 text-right font-semibold">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((r) => (
                  <tr key={r.id} className="border-b border-ink/15">
                    <td className="whitespace-nowrap py-2.5 pr-4 text-muted">{when(r.createdAt)}</td>
                    <td className="py-2.5 pr-4">
                      {r.name} <span className="text-xs text-muted">{r.email}</span>
                    </td>
                    <td className="py-2.5 pr-4 text-muted">{r.plan ?? "Free allowance"}</td>
                    <td className="py-2.5 text-right tabular-nums text-muted">{n(r.tokens)}</td>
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

/** What people without a plan get each calendar month. */
function FreeAllowance({ free, onSaved }: { free: UsageOverview["free"]; onSaved: () => void }) {
  const [messages, setMessages] = useState(free.messages === null ? "" : String(free.messages));
  const [tokens, setTokens] = useState(free.tokens === null ? "" : String(free.tokens));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const parse = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.floor(Number(v)) || 0));
    try {
      await usageApi.setFree({ messages: parse(messages), tokens: parse(tokens) });
      setMsg({ ok: true, text: "Saved. It applies to everyone without a plan straight away." });
      onSaved();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Could not save" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h2 className="display border-b border-ink pb-4 text-2xl">Free allowance</h2>
      <p className="mt-4 max-w-2xl text-sm text-muted">
        What a signed-in customer without a plan can use each calendar month. Blank means no limit, and 0 turns the assistant off for
        them. Plans have their own limits, set on the Plans page.
      </p>
      <form onSubmit={save} className="mt-4 grid max-w-xl grid-cols-2 gap-3">
        <Field label="Messages per month">
          <BoxInput type="number" min={0} max={10000000} step={1} placeholder="Unlimited" value={messages} onChange={(e) => setMessages(e.target.value)} />
        </Field>
        <Field label="Tokens per month">
          <BoxInput type="number" min={0} max={2000000000} step={1000} placeholder="Unlimited" value={tokens} onChange={(e) => setTokens(e.target.value)} />
        </Field>
        <div className="col-span-2 flex items-center gap-4">
          <button type="submit" disabled={busy} className="btn-ink py-2.5 disabled:opacity-60">
            {busy ? "Saving…" : "Save allowance"}
          </button>
          {msg && (
            <p role="status" className={`text-sm ${msg.ok ? "" : "text-terracotta"}`}>
              {msg.text}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
