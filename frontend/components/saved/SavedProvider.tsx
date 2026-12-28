"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { saved, type Collection } from "@/lib/saved";
import { useAccount } from "../account/AccountProvider";
import { SaveDialog } from "./SaveDialog";

type SavedContext = {
  /** `null` while loading or when signed out. */
  collections: Collection[] | null;
  setCollections: (c: Collection[]) => void;
  reload: () => Promise<void>;
  savedIds: Set<string>;
  /** Opens the "save to which collection?" popup. The visitor must be signed in. */
  openSave: (listingId: string, title: string) => void;
};

const Ctx = createContext<SavedContext | null>(null);

export function useSaved() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSaved must be used inside <SavedProvider>");
  return ctx;
}

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const { me } = useAccount();
  const userId = me?.id;
  const [collections, setCollections] = useState<Collection[] | null>(null);
  const [target, setTarget] = useState<{ id: string; title: string } | null>(null);

  const reload = useCallback(async () => setCollections(await saved.overview()), []);

  useEffect(() => {
    // Never show one customer's saves to the next person who signs in on this device.
    setCollections(null);
    if (userId) reload().catch(() => undefined);
    else setTarget(null);
  }, [userId, reload]);

  const savedIds = useMemo(() => new Set(collections?.flatMap((c) => c.listingIds)), [collections]);
  const openSave = useCallback((id: string, title: string) => setTarget({ id, title }), []);
  const value = useMemo(() => ({ collections, setCollections, reload, savedIds, openSave }), [collections, reload, savedIds, openSave]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <SaveDialog target={target} onClose={() => setTarget(null)} />
    </Ctx.Provider>
  );
}
