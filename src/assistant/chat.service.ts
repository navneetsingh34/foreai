import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { cardInclude, toCard, visibleListing } from '../public/public.service';
import { AssistantService } from './assistant.service';

/** How much of the conversation the AI is reminded of. Older messages stay on screen but cost nothing. */
const HISTORY = 8;

/** Stored with a reply: which listings were shown under it, and the search that found them. */
export type ReplyData = {
  listings: { id: string; label: string }[];
  search?: { params: Record<string, string>; total: number };
};

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assistant: AssistantService,
  ) {}

  /** Counts the message (402 when the allowance is spent) and returns the recent messages. */
  async start(userId: string, conversationId?: string) {
    const recent = conversationId
      ? await this.prisma.chatMessage.findMany({
          where: { conversation: { id: await this.owned(userId, conversationId) } },
          orderBy: { createdAt: 'desc' },
          take: HISTORY,
          select: { role: true, content: true, data: true },
        })
      : [];
    const { recordId } = await this.assistant.consume(userId);
    return { recordId, history: recent.reverse() };
  }

  /** Saves the question and the reply, and records what the reply cost. */
  async finish(recordId: string, m: { conversationId?: string; question: string; answer: string; data: ReplyData; input: number; output: number }) {
    const record = await this.prisma.aiUsage.findFirst({ where: { id: recordId, inputTokens: 0, outputTokens: 0 } });
    if (!record) throw new NotFoundException('Unknown message');

    const conversationId = m.conversationId
      ? await this.owned(record.userId, m.conversationId)
      : (await this.prisma.chatConversation.create({ data: { userId: record.userId, title: m.question.slice(0, 80) } })).id;

    const now = Date.now();
    await this.prisma.$transaction([
      this.prisma.chatMessage.create({ data: { conversationId, role: 'user', content: m.question, createdAt: new Date(now) } }),
      this.prisma.chatMessage.create({
        data: { conversationId, role: 'assistant', content: m.answer, data: m.data as unknown as Prisma.InputJsonValue, createdAt: new Date(now + 1) },
      }),
      this.prisma.chatConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date(now) } }),
      this.prisma.aiUsage.update({ where: { id: recordId }, data: { inputTokens: m.input, outputTokens: m.output } }),
    ]);
    return { conversationId, listings: await this.cards(m.data.listings.map((l) => l.id)) };
  }

  async list(userId: string) {
    const conversations = await this.prisma.chatConversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 30,
      select: { id: true, title: true, updatedAt: true },
    });
    return { conversations };
  }

  async get(userId: string, id: string) {
    await this.owned(userId, id);
    const rows = await this.prisma.chatMessage.findMany({ where: { conversationId: id }, orderBy: { createdAt: 'asc' } });
    const data = (v: Prisma.JsonValue) => v as unknown as ReplyData | null;
    const cards = await this.cards(rows.flatMap((r) => data(r.data)?.listings.map((l) => l.id) ?? []));
    return {
      messages: rows.map((r) => ({
        role: r.role,
        content: r.content,
        createdAt: r.createdAt,
        // A listing that has since been taken down simply isn't shown.
        listings: data(r.data)?.listings.flatMap((l) => cards.find((c) => c.id === l.id) ?? []) ?? [],
        search: data(r.data)?.search,
      })),
    };
  }

  async remove(userId: string, id: string) {
    await this.owned(userId, id);
    await this.prisma.chatConversation.delete({ where: { id } });
    return { ok: true };
  }

  /** 404 for someone else's conversation, exactly as for one that doesn't exist. */
  private async owned(userId: string, id: string) {
    const found = await this.prisma.chatConversation.findFirst({ where: { id, userId }, select: { id: true } });
    if (!found) throw new NotFoundException('Conversation not found');
    return found.id;
  }

  private async cards(ids: string[]) {
    if (!ids.length) return [];
    const rows = await this.prisma.listing.findMany({ where: { id: { in: ids }, ...visibleListing }, include: cardInclude });
    const cards = rows.map(toCard);
    return ids.flatMap((id) => cards.find((c) => c.id === id) ?? []);
  }
}
