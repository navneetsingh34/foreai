// "Ask AI about this property" chats, one per listing. The server doesn't store these, so they are kept in this
// browser, under the signed-in customer's id.

export type PropertyMessage = { question: string; answer: string; sources: string[]; unreadable: string[]; at: string };
export type PropertyChatRecord = { listingId: string; title: string; updatedAt: string; messages: PropertyMessage[] };

const key = (userId: string) => `foreai:property-chats:${userId}`;
export const PROPERTY_CHATS_CHANGED = "foreai:property-chats";

/** Newest first. */
export function loadPropertyChats(userId: string): PropertyChatRecord[] {
  try {
    const list = JSON.parse(localStorage.getItem(key(userId)) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function store(userId: string, list: PropertyChatRecord[]) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(list.slice(0, 30)));
  } catch {
    // Storage is full or blocked: the chat still works, it just isn't remembered.
  }
  window.dispatchEvent(new Event(PROPERTY_CHATS_CHANGED));
}

export function addPropertyMessage(userId: string, listingId: string, title: string, message: PropertyMessage) {
  const list = loadPropertyChats(userId);
  const messages = [...(list.find((c) => c.listingId === listingId)?.messages ?? []), message].slice(-50);
  store(userId, [{ listingId, title, updatedAt: message.at, messages }, ...list.filter((c) => c.listingId !== listingId)]);
}

export function removePropertyChat(userId: string, listingId: string) {
  store(userId, loadPropertyChats(userId).filter((c) => c.listingId !== listingId));
}
