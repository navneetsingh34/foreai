"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { assistant, type AiUsage } from "@/lib/account";
import { api, ApiError } from "@/lib/api";
import { USAGE_CHANGED } from "@/lib/usage";
import { useAccount } from "../account/AccountProvider";
import { Send, Sparkle } from "../ui/Icons";
import { addPropertyMessage, type PropertyMessage } from "./property-chats";
import { usePropertyChats } from "./PropertyChatList";
import { UsageLimitDialog } from "./UsageLimitDialog";

const suggested = ["Is there a redemption period?", "What are the payment terms?", "Who is the trustee?"];

/**
 * On the property page: the chat about this listing, right beside it. Questions and answers stay in this panel
 * (the listing keeps its place on the left), and the conversation is saved with the customer's other property chats.
 */
export function AskAIPanel({ listingId, title, documentCount }: { listingId: string; title: string; documentCount: number }) {
  const { me, openAuth } = useAccount();
  const [text, setText] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState<{ open: boolean; usage: AiUsage | null }>({ open: false, usage: null });
  const end = useRef<HTMLDivElement>(null);
  const messages: PropertyMessage[] = usePropertyChats().find((c) => c.listingId === listingId)?.messages ?? [];

  async function ask(question: string, as = me) {
    if (!question || asking) return;
    if (!as) {
      setText(question);
      return openAuth({ mode: "login", reason: "Sign in to ask about this property." });
    }
    setAsking(question);
    setText("");
    setError(null);
    try {
      const reply = await api<Pick<PropertyMessage, "answer" | "sources" | "unreadable">>("/ask", { method: "POST", body: JSON.stringify({ listingId, question }) });
      addPropertyMessage(as.id, listingId, title, { question, ...reply, at: new Date().toISOString() });
    } catch (err) {
      setText(question);
      if (err instanceof ApiError && err.status === 402) setLimit({ open: true, usage: await assistant.usage().catch(() => null) });
      else setError(err instanceof ApiError ? err.message : "Could not send that. Please try again.");
    } finally {
      setAsking(null);
      window.dispatchEvent(new Event(USAGE_CHANGED));
    }
  }

  useEffect(() => {
    if (messages.length || asking) end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, asking]);

  const unreadable = messages.at(-1)?.unreadable.length ?? 0;

  return (
    <div className="flex max-h-[80dvh] min-h-[420px] flex-col bg-ink text-cream md:h-[calc(100dvh-8rem)] md:max-h-none">
      <UsageLimitDialog open={limit.open} usage={limit.usage} onClose={() => setLimit((l) => ({ ...l, open: false }))} />

      <div className="flex items-center justify-between border-b border-cream/20 px-5 py-4">
        <p className="label flex items-center gap-2">
          <Sparkle className="h-4 w-4 text-terracotta" /> Ask AI
        </p>
        <span className="label text-[10px] text-cream/50">
          {documentCount} doc{documentCount === 1 ? "" : "s"} on file
        </span>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5" aria-live="polite">
        <p className="border-l-2 border-terracotta pl-3 text-[13px] leading-relaxed text-cream/75">
          Answers come only from this listing and its documents. AI can make mistakes, so confirm important points with the original source.
        </p>

        {messages.map((m) => (
          <div key={m.at} className="space-y-3">
            <p className="ml-6 whitespace-pre-line break-words rounded-sm bg-cream/10 px-3 py-2 text-[14px] leading-relaxed">{m.question}</p>
            <div className="mr-2">
              <p className="whitespace-pre-line break-words text-[14px] leading-relaxed text-cream/90">{m.answer}</p>
              {m.sources.length > 0 && <p className="mt-1.5 break-words text-[11px] text-cream/50">From: {m.sources.join(", ")}</p>}
            </div>
          </div>
        ))}

        {asking && (
          <div className="space-y-3">
            <p className="ml-6 break-words rounded-sm bg-cream/10 px-3 py-2 text-[14px] leading-relaxed">{asking}</p>
            <p className="animate-pulse text-[14px] text-cream/60">Reading the listing…</p>
          </div>
        )}

        {unreadable > 0 && (
          <p className="text-[11px] text-cream/50">
            {unreadable === 1 ? "1 document is a scan" : `${unreadable} documents are scans`} that the AI can&rsquo;t read yet.
          </p>
        )}

        {!asking && (
          <div className="flex flex-wrap gap-2">
            {suggested.map((q) => (
              <button key={q} type="button" onClick={() => ask(q)} className="rounded-sm border border-cream/25 px-3 py-1.5 text-xs text-cream/80 hover:border-terracotta hover:text-cream">
                {q}
              </button>
            ))}
          </div>
        )}

        {messages.length > 0 && (
          <p className="text-[11px] text-cream/45">
            <Link href="/assistant" className="underline decoration-terracotta underline-offset-4 hover:text-cream">Search all listings with AI</Link>
          </p>
        )}
        <div ref={end} />
      </div>

      {error && (
        <p role="alert" className="border-t border-cream/20 px-5 py-2 text-xs text-terracotta">
          {error}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(text.trim());
        }}
        className="flex border-t border-cream/20"
      >
        <input
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
          aria-label="Your question about this property"
          placeholder="Ask about the listing, the terms, the notice…"
          className="w-full min-w-0 bg-transparent px-5 py-4 text-sm text-cream placeholder:text-cream/40 focus:outline-none"
        />
        <button type="submit" disabled={Boolean(asking) || !text.trim()} aria-label="Ask" className="flex items-center bg-terracotta px-5 disabled:opacity-40">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
