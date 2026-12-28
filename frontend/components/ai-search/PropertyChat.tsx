"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { assistant, type AiUsage } from "@/lib/account";
import { api, ApiError } from "@/lib/api";
import { USAGE_CHANGED } from "@/lib/usage";
import { useAccount } from "../account/AccountProvider";
import { AiUsageMeter } from "../account/AiUsageMeter";
import { Send } from "../ui/Icons";
import { AIMessage, UserMessage } from "./ChatMessage";
import { addPropertyMessage, type PropertyMessage } from "./property-chats";
import { PropertyChatList, usePropertyChats } from "./PropertyChatList";
import { UsageLimitDialog } from "./UsageLimitDialog";

const suggested = ["Is there a redemption period?", "What are the payment terms?", "Who is the trustee?"];

const time = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** The ask page: the assistant's layout, holding the chat about one listing. */
export function PropertyChat({ listingId, title, place }: { listingId: string; title: string; place: string }) {
  const { me, openAuth } = useAccount();
  const [text, setText] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [limit, setLimit] = useState<{ open: boolean; usage: AiUsage | null }>({ open: false, usage: null });
  const end = useRef<HTMLDivElement>(null);
  const messages: PropertyMessage[] = usePropertyChats().find((c) => c.listingId === listingId)?.messages ?? [];

  async function ask(question: string) {
    if (!question || asking) return;
    if (!me) {
      setText(question);
      return openAuth({ mode: "login", reason: "Sign in to ask about this property." });
    }

    setAsking(question);
    setText("");
    setError(null);
    try {
      const reply = await api<Pick<PropertyMessage, "answer" | "sources" | "unreadable">>("/ask", { method: "POST", body: JSON.stringify({ listingId, question }) });
      addPropertyMessage(me.id, listingId, title, { question, ...reply, at: new Date().toISOString() });
    } catch (err) {
      setText(question);
      if (err instanceof ApiError && err.status === 402) {
        setLimit({ open: true, usage: await assistant.usage().catch(() => null) });
      } else {
        setError(err instanceof ApiError ? err.message : "Could not send that. Please try again.");
      }
    } finally {
      setAsking(null);
      window.dispatchEvent(new Event(USAGE_CHANGED));
    }
  }

  // Ask the question brought over from the property page, once we know who is signed in. It travels in session
  // storage, not the URL, so reloading or sharing this page never asks it again.
  useEffect(() => {
    if (me === undefined) return;
    const question = sessionStorage.getItem(`ask:${listingId}`);
    if (!question) return;
    sessionStorage.removeItem(`ask:${listingId}`);
    ask(question);
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (messages.length || asking) end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, asking]);

  const unreadable = messages.at(-1)?.unreadable.length ?? 0;

  return (
    <div className="relative flex min-h-0 flex-1">
      <UsageLimitDialog open={limit.open} usage={limit.usage} onClose={() => setLimit((l) => ({ ...l, open: false }))} />

      <aside className={`${menu ? "absolute inset-0 z-20 flex" : "hidden"} w-full flex-col bg-paper lg:static lg:flex lg:w-80 lg:shrink-0 lg:border-r lg:border-ink`}>
        <div className="p-6">
          <Link href="/assistant" className="btn-line w-full">
            Search all listings with AI
          </Link>
        </div>
        <AiUsageMeter />
        <div className="min-h-0 flex-1 overflow-y-auto border-t border-ink px-6 py-5" onClick={() => setMenu(false)}>
          <PropertyChatList current={listingId} />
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
            <div className="border-b border-ink pb-5">
              <p className="label text-terracotta">Ask AI about this property</p>
              <h1 className="display mt-2 text-3xl leading-tight md:text-4xl">{title}</h1>
              <p className="mt-1 text-muted">{place}</p>
              <p className="mt-4 text-sm leading-relaxed text-muted">
                Answers come only from this listing and its documents. AI can make mistakes, so confirm important points with
                the original source.
              </p>
            </div>

            {messages.map((m) => (
              <div key={m.at} className="space-y-10">
                <UserMessage time={time(m.at)}>
                  <span className="whitespace-pre-line break-words">{m.question}</span>
                </UserMessage>
                <AIMessage time={time(m.at)}>
                  <p className="whitespace-pre-line break-words text-[15px] leading-relaxed">{m.answer}</p>
                  {m.sources.length > 0 && <p className="mt-2 break-words text-xs text-muted">From: {m.sources.join(", ")}</p>}
                </AIMessage>
              </div>
            ))}

            {asking && (
              <>
                <UserMessage time="now">
                  <span className="break-words">{asking}</span>
                </UserMessage>
                <AIMessage time="now">
                  <p className="animate-pulse text-[15px] text-muted">Reading the listing…</p>
                </AIMessage>
              </>
            )}

            {unreadable > 0 && (
              <p className="text-xs text-muted">
                {unreadable === 1 ? "1 document is a scan" : `${unreadable} documents are scans`} that the AI can&rsquo;t read yet.
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {suggested.map((q) => (
                <button key={q} type="button" disabled={Boolean(asking)} onClick={() => ask(q)} className="border border-ink/30 px-4 py-2.5 text-sm hover:border-terracotta disabled:opacity-40">
                  {q}
                </button>
              ))}
            </div>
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
                ask(text.trim());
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
                placeholder="Ask about the listing, the terms, the notice…"
                aria-label="Your question about this property"
                className="block min-h-[56px] w-full resize-none bg-transparent px-4 py-4 text-[15px] placeholder:text-muted focus:outline-none"
              />
              <button type="submit" disabled={Boolean(asking) || !text.trim()} aria-label="Ask" className="m-2 flex h-10 w-10 shrink-0 items-center justify-center bg-terracotta text-cream disabled:opacity-40">
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
