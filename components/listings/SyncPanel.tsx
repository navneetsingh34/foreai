"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { syncApi, type SyncStatus } from "@/lib/listings";
import { toast } from "@/lib/toast";

function when(iso?: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** "Check for new listings now" for the Pioneer sync, with the result of the last run. Hidden until the backend is configured for it. */
export function SyncPanel({ onFinished }: { onFinished?: () => void }) {
  const [st, setSt] = useState<SyncStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const wasRunning = useRef(false);

  const load = useCallback(async () => {
    try {
      const s = await syncApi.status();
      setSt(s);
      setError(null);
      if (wasRunning.current && !s.running) onFinished?.();
      wasRunning.current = !!s.running;
    } catch (e) {
      setError((e as Error).message);
    }
  }, [onFinished]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!st?.running) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [st?.running, load]);

  async function start() {
    setStarting(true);
    try {
      const r = await syncApi.run();
      toast(r.alreadyRunning ? "A sync is already running." : "Sync started.");
      wasRunning.current = true;
      setSt((p) => ({ ...(p ?? { configured: true }), configured: true, running: true }));
      setTimeout(load, 3000);
    } catch (e) {
      toast((e as Error).message, 6000);
    } finally {
      setStarting(false);
    }
  }

  if (st && !st.configured) return null;
  const last = st?.last;
  const busy = starting || !!st?.running;

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-ink/30 bg-paper/50 px-5 py-4">
      <div className="min-w-0 text-sm">
        <p className="label text-[10px] text-muted">Pioneer sync · also runs every night at 2 am</p>
        {error ? (
          <p className="mt-1 text-terracotta">{error}</p>
        ) : st?.running ? (
          <p className="mt-1">Checking Pioneer now… this takes a minute or two.</p>
        ) : last ? (
          <p className="mt-1">
            Last run {when(last.finishedAt ?? last.startedAt)}:{" "}
            {last.ok ? `${last.created ?? 0} new, ${last.updated ?? 0} changed, ${last.unchanged ?? 0} unchanged${last.gone ? `, ${last.gone} no longer listed` : ""}${last.dryRun ? " (practice run, nothing saved)" : ""}.` : <span className="text-terracotta">failed{last.error ? ` (${last.error})` : ""}.</span>}
          </p>
        ) : (
          <p className="mt-1 text-muted">{st ? "No run yet." : "Loading…"}</p>
        )}
      </div>
      <button type="button" onClick={start} disabled={busy} className="label border border-ink bg-ink px-5 py-3 text-[11px] text-cream transition-opacity hover:opacity-90 disabled:opacity-50">
        {busy ? "Working…" : "Check for new listings now"}
      </button>
    </div>
  );
}
