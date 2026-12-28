import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { AskService } from '../assistant/ask.service';
import { ChatService } from '../assistant/chat.service';
import { PublicService } from '../public/public.service';
import { AiLimitsService, today } from './ai-limits.service';
import { CHAT_SYSTEM_PROMPT, TOOLS } from './chat-prompt';
import { DeepseekService, type ChatTurn } from './deepseek.service';
import { cleanResult, toPublicQuery } from './filters';

const MAX_LOOKUPS = 3;
/** The website stops waiting after 30 seconds. */
const DEADLINE_MS = 24_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Card = Record<string, unknown> & { id: string; address: string | null; city: string | null };
type Shown = { id: string; label: string };
type History = { role: string; content: string; data: unknown };

const label = (l: { address?: unknown; city?: unknown }) => [l.address, l.city].filter(Boolean).join(', ') || 'address not published';

/** What the lookups have shown so far; it goes under the reply. */
type Seen = { listings: Shown[]; search?: { params: Record<string, string>; total: number } };

/**
 * The assistant chat. ChatService checks the plan allowance and keeps the history; DeepSeek decides what to look up,
 * and the looking up is done by PublicService, the same code the public listings API uses.
 */
@Injectable()
export class AiChatService {
  private readonly logger = new Logger(AiChatService.name);

  constructor(
    private readonly model: DeepseekService,
    private readonly limits: AiLimitsService,
    private readonly chats: ChatService,
    private readonly asks: AskService,
    private readonly listings: PublicService,
  ) {}

  private async runTool(name: string, args: string, seen: Seen): Promise<unknown> {
    let input: Record<string, unknown>;
    try {
      input = JSON.parse(args || '{}');
    } catch {
      return { error: 'Arguments were not valid json' };
    }

    if (name === 'search_listings') {
      // The same checks as the search box: anything unknown or out of range is dropped.
      const { filters } = cleanResult(input);
      const found = (await this.listings.list(toPublicQuery(filters, 5))) as unknown as { total: number; items: Card[] };
      seen.listings = found.items.map((l) => ({ id: l.id, label: label(l) }));
      seen.search = { params: filters as Record<string, string>, total: found.total };
      return {
        filtersUsed: filters,
        total: found.total,
        listings: found.items.map(({ id, address, city, county, listingType, saleType, status, listPrice, openingBid, beds, baths, sqft, saleDate }) => ({
          id, address, city, county, listingType, saleType, status, listPrice, openingBid, beds, baths, sqft, saleDate,
        })),
      };
    }

    if (name === 'get_listing' && typeof input.id === 'string' && UUID.test(input.id)) {
      const listing = (await this.listings.get(input.id).catch(() => null)) as unknown as
        | (Card & { parties: { role: string }[]; documents: { filename: string }[] })
        | null;
      if (!listing) return { error: 'No such listing' };
      if (!seen.listings.some((l) => l.id === listing.id)) seen.listings = [{ id: listing.id, label: label(listing) }];
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { photos: _photos, photoId: _photoId, parties, documents, ...facts } = listing as Card & {
        photos?: unknown;
        photoId?: unknown;
        parties: { role: string }[];
        documents: { filename: string }[];
      };
      return {
        ...facts,
        // Homeowners' names are not passed on to the AI company.
        parties: parties.filter((p) => p.role !== 'borrower' && p.role !== 'defendant'),
        documents: documents.map((d) => d.filename),
        note: 'Document contents can be asked about on the listing page, under "Ask AI about this property".',
      };
    }

    return { error: 'Unknown tool' };
  }

  private async answer(message: string, history: History[]) {
    const turns: ChatTurn[] = [
      { role: 'system', content: CHAT_SYSTEM_PROMPT },
      { role: 'system', content: `Today is ${today()}.` },
      ...history.map((h): ChatTurn => {
        // So that "tell me about the second one" can be understood.
        const shown = (h.data as { listings?: Shown[] } | null)?.listings?.map((l, i) => `${i + 1}. ${l.label} (id ${l.id})`).join('; ');
        return { role: h.role === 'assistant' ? 'assistant' : 'user', content: h.content.slice(0, 1200) + (shown ? `\n[Cards shown: ${shown}]` : '') };
      }),
      { role: 'user', content: message },
    ];
    const seen: Seen = { listings: [] };
    const signal = AbortSignal.timeout(DEADLINE_MS);
    let input = 0;
    let output = 0;

    for (let round = 0; ; round++) {
      const reply = await this.model.complete(turns, { tools: TOOLS, toolChoice: round < MAX_LOOKUPS ? 'auto' : 'none', signal });
      input += reply.inputTokens;
      output += reply.outputTokens;
      if (!reply.toolCalls.length) {
        // The "[Cards shown]" note is for the model only, should it copy it.
        const text = reply.content.replace(/\[Cards shown:[^\]]*\]/g, '').trim();
        if (!text) throw new Error('Empty reply');
        return { text: text.slice(0, 4000), seen, input, output };
      }
      turns.push({ role: 'assistant', content: reply.content, tool_calls: reply.toolCalls });
      for (const call of reply.toolCalls.slice(0, 4)) {
        turns.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(await this.runTool(call.function.name, call.function.arguments, seen)) });
      }
      // Every call needs a reply, including any beyond the four that were run.
      for (const call of reply.toolCalls.slice(4)) turns.push({ role: 'tool', tool_call_id: call.id, content: '{"error":"Too many lookups"}' });
    }
  }

  async chat(userId: string, message: string, conversationId?: string) {
    if (!this.model.isConfigured()) throw new ServiceUnavailableException('The assistant is not set up');
    this.limits.ask(today());
    // 402 when the allowance is spent.
    const { recordId, history } = await this.chats.start(userId, conversationId);

    try {
      const { text, seen, input, output } = await this.answer(message, history);
      const saved = await this.chats.finish(recordId, { conversationId, question: message, answer: text, data: seen, input, output });
      this.logger.log(`chat: ${input}+${output} tokens`);
      return { conversationId: saved.conversationId, reply: text, listings: saved.listings, search: seen.search };
    } catch (err) {
      this.logger.warn(`Chat failed: ${err instanceof Error ? err.message : String(err)}`);
      await this.asks.finish(recordId, null).catch(() => undefined);
      throw new ServiceUnavailableException('The assistant could not answer just now. Your message was not counted.');
    }
  }
}
