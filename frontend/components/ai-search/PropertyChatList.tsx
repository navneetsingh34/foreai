"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "../account/AccountProvider";
import { useConfirm } from "../ui/ConfirmProvider";
import { loadPropertyChats, PROPERTY_CHATS_CHANGED, removePropertyChat, type PropertyChatRecord } from "./property-chats";

/** The customer's property chats, one per listing. */
export function usePropertyChats() {
  const { me } = useAccount();
  const userId = me?.id;
  const [list, setList] = useState<PropertyChatRecord[]>([]);

  useEffect(() => {
    const read = () => setList(userId ? loadPropertyChats(userId) : []);
    read();
    window.addEventListener(PROPERTY_CHATS_CHANGED, read);
    return () => window.removeEventListener(PROPERTY_CHATS_CHANGED, read);
  }, [userId]);

  return list;
}

export function PropertyChatList({ current }: { current?: string }) {
  const { me } = useAccount();
  const confirm = useConfirm();
  const list = usePropertyChats();

  async function remove(c: PropertyChatRecord) {
    if (!me || !(await confirm({ title: "Delete this chat?", message: `Your questions about “${c.title}” will be removed for good.`, confirmLabel: "Delete" }))) return;
    removePropertyChat(me.id, c.listingId);
  }

  return (
    <>
      <p className="label mb-3 text-muted">Property chats</p>
      {list.length === 0 && <p className="text-sm text-muted">Nothing yet. Ask about a property from its page.</p>}
      <ul className="space-y-1">
        {list.map((c) => (
          <li key={c.listingId} className="flex items-center gap-2">
            <Link
              href={`/property/${c.listingId}/ask`}
              aria-current={c.listingId === current}
              className={`min-w-0 flex-1 truncate py-1.5 font-display text-[15px] hover:text-terracotta ${c.listingId === current ? "text-terracotta" : ""}`}
            >
              {c.title}
            </Link>
            <button type="button" onClick={() => remove(c)} aria-label={`Delete chat: ${c.title}`} className="shrink-0 px-2 py-1 text-muted hover:text-terracotta">
              ✕
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
