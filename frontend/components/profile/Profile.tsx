"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { account, billing, type MySubscription } from "@/lib/account";
import { saved } from "@/lib/saved";
import { useAccount } from "../account/AccountProvider";
import { AiUsageMeter } from "../account/AiUsageMeter";
import { SavedListings } from "./SavedListings";

export function Profile() {
  const { me, openAuth } = useAccount();

  if (me === undefined) return <p className="text-muted">Loading your profile…</p>;
  if (!me) {
    return (
      <div className="border border-dashed border-ink/40 px-6 py-14 text-center">
        <h1 className="display text-4xl">Your profile</h1>
        <p className="mt-3 text-muted">Sign in to see your saved listings and account.</p>
        <button type="button" onClick={() => openAuth()} className="btn-accent mt-6">
          Sign in
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-8 md:grid-cols-12">
        <div className="md:col-span-7">
          <Details key={me.id} />
        </div>
        <div className="border border-ink md:col-span-5">
          <Plan />
          <AiUsageMeter />
        </div>
      </div>
      <SavedListings />
    </>
  );
}

function Details() {
  const router = useRouter();
  const { me, setMe } = useAccount();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!me) return null;

  async function rename(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setMe(await saved.updateName(name!.trim()));
      setName(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your name.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleAlerts(enabled: boolean) {
    setBusy(true);
    setError("");
    try {
      setMe(await saved.setAlerts(enabled));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change your email setting.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      await account.logout();
    } finally {
      setMe(null);
      router.refresh();
    }
  }

  return (
    <div>
      <p className="label text-terracotta">My profile</p>
      <div className="mt-4 flex items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center bg-terracotta font-display text-3xl text-cream">
          {me.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="display break-words text-4xl leading-tight md:text-5xl">{me.name}</h1>
          <p className="break-all text-muted">{me.email}</p>
        </div>
      </div>

      {name === null ? (
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => setName(me.name)} className="btn-line">
            Edit name
          </button>
          <button type="button" onClick={signOut} className="btn-line">
            Sign out
          </button>
        </div>
      ) : (
        <form onSubmit={rename} className="mt-6 flex max-w-md flex-wrap items-end gap-3">
          <label className="min-w-[200px] flex-1">
            <span className="label text-muted">Name</span>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required className="field" />
          </label>
          <button type="submit" disabled={busy || name.trim().length < 2} className="btn-accent disabled:opacity-40">
            Save
          </button>
          <button type="button" onClick={() => setName(null)} className="btn-line">
            Cancel
          </button>
        </form>
      )}
      <label className="mt-6 flex max-w-md cursor-pointer items-start gap-3 border-t border-ink/20 pt-4">
        <input
          type="checkbox"
          checked={me.emailAlerts}
          disabled={busy}
          onChange={(e) => toggleAlerts(e.target.checked)}
          className="mt-1 h-4 w-4 accent-terracotta"
        />
        <span className="text-sm">
          Email me when a saved property is sold
          <span className="block text-xs text-muted">One email per property. You can turn this off any time.</span>
        </span>
      </label>
      {error && (
        <p role="alert" className="mt-3 text-sm text-terracotta">
          {error}
        </p>
      )}
    </div>
  );
}

/** Current subscription, with a way to Stripe's billing page or the plans. */
function Plan() {
  const [sub, setSub] = useState<MySubscription | null | undefined>(undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    billing
      .subscription()
      .then(setSub)
      .catch(() => setSub(null));
  }, []);

  async function manage() {
    setError("");
    try {
      window.location.assign((await billing.portal()).url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open billing.");
    }
  }

  return (
    <div className="px-6 py-5">
      <p className="label text-terracotta">Plan</p>
      <p className="display mt-2 text-3xl">{sub === undefined ? "…" : (sub?.plan.name ?? "Free")}</p>
      {sub?.recurring ? (
        <button type="button" onClick={manage} className="mt-2 text-sm underline decoration-terracotta underline-offset-4">
          Manage billing
        </button>
      ) : (
        <Link href="/pricing" className="mt-2 inline-block text-sm underline decoration-terracotta underline-offset-4">
          See plans
        </Link>
      )}
      {error && <p className="mt-2 text-sm text-terracotta">{error}</p>}
    </div>
  );
}
