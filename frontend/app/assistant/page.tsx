import Link from "next/link";
import { AssistantGate } from "@/components/account/AssistantGate";
import { Chat } from "@/components/ai-search/Chat";
import { Logo } from "@/components/ui/Logo";

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;

  return (
    <div className="flex h-[100dvh] flex-col">
      <AssistantGate />
      {/* Slim app header */}
      <header className="flex items-center justify-between border-b border-ink px-4 py-3 md:px-8">
        <div className="flex items-center gap-6">
          <Logo />
          <span className="label hidden text-muted md:inline">AI Assistant</span>
        </div>
        <Link href="/" className="label hover:text-terracotta">← Back to listings</Link>
      </header>

      <Chat initial={typeof q === "string" ? q.slice(0, 500) : ""} />
    </div>
  );
}
