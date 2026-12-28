"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { assistant, type AiUsage } from "@/lib/account";
import { ApiError } from "@/lib/api";
import { USAGE_CHANGED } from "@/lib/usage";
import { useAccount } from "../account/AccountProvider";
import { AiUsageMeter } from "../account/AiUsageMeter";
import { PropertyCard } from "../property/PropertyCard";
import { useConfirm } from "../ui/ConfirmProvider";
import { Plus, Send } from "../ui/Icons";
import { PropertyChatList } from "./PropertyChatList";
import { chats, type Conversation, type Message } from "./chat-api";
import { AIMessage, UserMessage } from "./ChatMessage";
import { UsageLimitDialog } from "./UsageLimitDialog";

const examples = [
  "3 bedroom homes in Meridian under $450k",
  "Which auctions are coming up soonest?",
  "What is the difference between a trustee and a sheriff sale?",
];

const time = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const message = (err: unknown) => (err instanceof ApiError ? err.message : "Something went wrong. Please try again.");

/** The assistant: a conversation that searches the listings, with the customer's earlier chats beside it. */
export function Chat({ initial = "" }: { initial?: string }) {
  const { me, openAuth } = useAccount();
  const confirm = useConfirm();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState(initial);
  const [sending, setSending] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [limit, setLimit] = useState<{ open: boolean; usage: AiUsage | null }>({ open: false, usage: null });
  const end = useRef<HTMLDivElement>(null);
  const userId = me?.id;

  const loadList = useCallback(() => {
    chats
      .list()
      .then(setConversations)
      .catch(() => undefined);
  }, []);

  // Signing out, or in as someone else, must not leave the previous person's chat on screen.
  useEffect(() => {
    setConversations([]);
    setMessages([]);
    setCurrent(null);
    setError(null);
    if (userId) loadList();
  }, [userId, loadList]);

  useEffect(() => {
    if (messages.length || sending) end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  async function open(id: string | null) {
    if (sending) return;
    setMenu(false);
    setError(null);
    setCurrent(id);
    setMessages([]);
    if (!id) return;
    setLoading(true);
    try {
      setMessages(await chats.get(id));
    } catch (err) {
      setError(message(err));
    } finally {
      setLoading(false);
    }
  }

  async function remove(c: Conversation) {
    if (!(await confirm({ title: "Delete this chat?", message: `“${c.title}” will be removed for good.`, confirmLabel: "Delete" }))) return;
    try {
      await chats.remove(c.id);
      if (c.id === current) open(null);
      loadList();
    } catch (err) {
      setError(message(err));
    }
  }

  async function send(question: string) {
    if (!question || sending || loading) return;
    if (!me) {
      setText(question);
      return openAuth({ mode: "login", reason: "Sign in to chat with FOREAI.", next: "/assistant" });
    }

    setSending(question);
    setText("");
    setError(null);
    try {
      const reply = await chats.send(question, current);
      const createdAt = new Date().toISOString();
      setCurrent(reply.conversationId);
      setMessages((list) => [
        ...list,
        { role: "user", content: question, createdAt, listings: [] },
        { role: "assistant", content: reply.reply, createdAt, listings: reply.listings, search: reply.search },
      ]);
      loadList();
    } catch (err) {
      setText(question);
      if (err instanceof ApiError && err.status === 402) {
        setLimit({ open: true, usage: await assistant.usage().catch(() => null) });
      } else {
        setError(message(err));
      }
    } finally {
      setSending(null);
      window.dispatchEvent(new Event(USAGE_CHANGED));
    }
  }

  return (
    <div className="relative flex min-h-0 flex-1">
      <UsageLimitDialog open={limit.open} usage={limit.usage} onClose={() => setLimit((l) => ({ ...l, open: false }))} />

      {/* Allowance and earlier chats. A side column on wide screens, a panel over the chat on narrow ones. */}
      <aside className={`${menu ? "absolute inset-0 z-20 flex" : "hidden"} w-full flex-col bg-paper lg:static lg:flex lg:w-80 lg:shrink-0 lg:border-r lg:border-ink`}>
        <div className="p-6">
          <button type="button" onClick={() => open(null)} disabled={Boolean(sending)} className="btn-line w-full">
            <Plus /> New chat
          </button>
        </div>
        <AiUsageMeter />
        <div className="min-h-0 flex-1 overflow-y-auto border-t border-ink px-6 py-5">
          <p className="label mb-3 text-muted">Your chats</p>
          {conversations.length === 0 && <p className="text-sm text-muted">Nothing yet.</p>}
          <ul className="space-y-1">
            {conversations.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => open(c.id)}
                  aria-current={c.id === current}
                  className={`min-w-0 flex-1 truncate py-1.5 text-left font-display text-[15px] hover:text-terracotta ${c.id === current ? "text-terracotta" : ""}`}
                >
                  {c.title}
                </button>
                <button type="button" onClick={() => remove(c)} disabled={Boolean(sending)} aria-label={`Delete chat: ${c.title}`} className="shrink-0 px-2 py-1 text-muted hover:text-terracotta">
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <PropertyChatList />
          </div>
        </div>
        <Link href="/listings" className="label border-t border-ink px-6 py-4 hover:text-terracotta">
          Browse all listings →
        </Link>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <button type="button" onClick={() => setMenu(true)} className="label border-b border-ink/30 px-4 py-2.5 text-left lg:hidden">
          Your chats and usage
        </button>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-10 px-4 py-10 md:px-0" aria-live="polite">
            {!current && messages.length === 0 && !sending && (
              <div>
                <h1 className="display text-4xl leading-tight md:text-5xl">
                  What are you <em className="text-terracotta">looking for?</em>
                </h1>
                <p className="mt-4 text-[15px] leading-relaxed text-muted">
                  Ask in plain words. FOREAI searches the published listings and shows you what it finds. AI can make mistakes, so
                  confirm important points with the original source.
                </p>
                <div className="mt-6 flex flex-col items-start gap-2">
                  {examples.map((q) => (
                    <button key={q} type="button" onClick={() => send(q)} className="border border-ink/30 px-4 py-2.5 text-left text-sm hover:border-terracotta">
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && <p className="animate-pulse text-muted">Opening the chat…</p>}

            {messages.map((m, i) =>
              m.role === "user" ? (
                <UserMessage key={i} time={time(m.createdAt)}>
                  <span className="whitespace-pre-line break-words">{m.content}</span>
                </UserMessage>
              ) : (
                <AIMessage key={i} time={time(m.createdAt)}>
                  <p className="whitespace-pre-line break-words text-[15px] leading-relaxed">{m.content}</p>
                  {m.listings.length > 0 && (
                    <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                      {m.listings.map((p) => (
                        <PropertyCard key={p.id} p={p} variant="mini" />
                      ))}
                    </div>
                  )}
                  {m.search && m.search.total > m.listings.length && (
                    <Link
                      href={`/listings?${new URLSearchParams(m.search.params)}#results`}
                      className="mt-4 inline-block text-sm underline decoration-terracotta underline-offset-4"
                    >
                      See all {m.search.total} on the listings page
                    </Link>
                  )}
                </AIMessage>
              ),
            )}

            {sending && (
              <>
                <UserMessage time="now">
                  <span className="break-words">{sending}</span>
                </UserMessage>
                <AIMessage time="now">
                  <p className="animate-pulse text-[15px] text-muted">Looking through the listings…</p>
                </AIMessage>
              </>
            )}
            <div ref={end} />
          </div>
        </div>

        <div className="border-t border-ink bg-cream">
          <div className="mx-auto max-w-3xl px-4 py-4 md:px-0">
            {error && (
              <p role="alert" className="mb-2 text-sm text-terracotta">
                {error}
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(text.trim());
              }}
              className="flex items-end border border-ink/40 bg-paper/60 focus-within:border-terracotta"
            >
              <textarea
                rows={1}
                value={text}
                maxLength={500}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Describe the home you're looking for…"
                aria-label="Message FOREAI"
                className="block min-h-[56px] w-full resize-none bg-transparent px-4 py-4 text-[15px] placeholder:text-muted focus:outline-none"
              />
              <button
                type="submit"
                disabled={Boolean(sending) || loading || !text.trim()}
                aria-label="Send message"
                className="m-2 flex h-10 w-10 shrink-0 items-center justify-center bg-terracotta text-cream disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
