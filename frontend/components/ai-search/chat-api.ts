// The assistant chat: sending, and reading the history, both go to the backend.

import { api } from "@/lib/api";
import type { ListingCard } from "@/lib/listings";

export type ChatSearch = { params: Record<string, string>; total: number };
export type Message = { role: string; content: string; createdAt: string; listings: ListingCard[]; search?: ChatSearch };
export type Conversation = { id: string; title: string; updatedAt: string };

export const chats = {
  list: () => api<{ conversations: Conversation[] }>("/assistant/conversations").then((r) => r.conversations),
  get: (id: string) => api<{ messages: Message[] }>(`/assistant/conversations/${encodeURIComponent(id)}`).then((r) => r.messages),
  remove: (id: string) => api<{ ok: boolean }>(`/assistant/conversations/${encodeURIComponent(id)}`, { method: "DELETE" }),
  send: (message: string, conversationId: string | null) =>
    api<{ conversationId: string; reply: string; listings: ListingCard[]; search?: ChatSearch }>("/chat", {
      method: "POST",
      body: JSON.stringify({ message, conversationId: conversationId ?? undefined }),
    }),
};
