import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PublicService } from '../public/public.service';
import { AssistantService } from './assistant.service';

/** Roughly 6,000 tokens: keeps one question about a very long notice affordable. */
const DOCUMENT_CHARS = 24_000;

/** Homeowners' names are not passed on to the AI company. */
const WITHHELD_ROLES = ['borrower', 'defendant'];

@Injectable()
export class AskService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly listings: PublicService,
    private readonly assistant: AssistantService,
  ) {}

  /**
   * Counts the question (402 when the allowance is spent) and returns only what the public listing page already
   * shows, plus the text of its public documents.
   */
  async start(userId: string, listingId: string) {
    const listing = await this.listings.get(listingId); // 404 for a hidden or unknown listing
    const texts = await this.prisma.document.findMany({
      where: { listingId, isPublic: true },
      orderBy: { createdAt: 'asc' },
      select: { filename: true, type: true, extractedText: true },
    });

    let room = DOCUMENT_CHARS;
    const documents: { name: string; type: string; text: string; cut: boolean }[] = [];
    const unreadable: string[] = [];
    for (const d of texts) {
      const text = d.extractedText?.trim();
      if (!text) {
        unreadable.push(d.filename);
        continue;
      }
      documents.push({ name: d.filename, type: d.type, text: text.slice(0, room), cut: text.length > room });
      room = Math.max(0, room - text.length);
    }

    const { photos: _photos, documents: _documents, id: _id, parties, ...facts } = listing as typeof listing & { id: string };
    const { recordId, usage } = await this.assistant.consume(userId);
    return {
      recordId,
      usage,
      listing: { ...facts, parties: parties.filter((p) => !WITHHELD_ROLES.includes(p.role)) },
      documents: documents.filter((d) => d.text),
      unreadable,
    };
  }

  /** Records what the answer cost, or gives the question back when there was no answer. */
  async finish(recordId: string, tokens: { input: number; output: number } | null) {
    // Only a question that hasn't been finished yet can be changed.
    const open = { id: recordId, inputTokens: 0, outputTokens: 0 };
    if (!tokens) await this.prisma.aiUsage.deleteMany({ where: open });
    else await this.prisma.aiUsage.updateMany({ where: open, data: { inputTokens: tokens.input, outputTokens: tokens.output } });
  }
}
