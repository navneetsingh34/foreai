"use client";

import { useSyncExternalStore } from "react";
import { toastStore, type Toast } from "@/lib/toast";

const none: Toast[] = [];

export function Toaster() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get, () => none);
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-6 right-6 z-[100] flex flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} role="status" className="flex items-center gap-3 border border-ink bg-cream px-5 py-3 shadow-lg">
          <span className="h-2 w-2 bg-terracotta" />
          <span className="label text-ink">{t.message}</span>
        </div>
      ))}
    </div>
  );
}
