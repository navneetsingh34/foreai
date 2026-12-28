import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { AskService } from '../assistant/ask.service';
import { AiLimitsService, today } from './ai-limits.service';
import { askMessage, ASK_SYSTEM_PROMPT, type ListingContext } from './ask-prompt';
import { DeepseekService } from './deepseek.service';

/**
 * "Ask AI about this property". AskService checks the plan allowance and hands over the listing's public facts;
 * DeepSeek writes the answer. A question that gets no answer is not counted.
 */
@Injectable()
export class AiAskService {
  private readonly logger = new Logger(AiAskService.name);

  constructor(
    private readonly model: DeepseekService,
    private readonly limits: AiLimitsService,
    private readonly data: AskService,
  ) {}

  async ask(userId: string, listingId: string, question: string) {
    if (!this.model.isConfigured()) throw new ServiceUnavailableException('AI answers are not set up');

    const date = today();
    this.limits.ask(date);
    // 402 when the allowance is spent, 404 for a hidden or unknown listing.
    const context = await this.data.start(userId, listingId);

    try {
      const reply = await this.model.askModel(ASK_SYSTEM_PROMPT, askMessage(context as unknown as ListingContext, question, date), {
        maxTokens: 600,
        timeoutMs: 20_000,
      });
      const { answer, sources } = (reply.json ?? {}) as { answer?: unknown; sources?: unknown };
      if (typeof answer !== 'string' || !answer.trim()) throw new Error('No answer in the reply');

      await this.data.finish(context.recordId, { input: reply.inputTokens, output: reply.outputTokens });
      this.logger.log(`ask: ${reply.inputTokens}+${reply.outputTokens} tokens`);

      // Only names we actually gave the model can be shown as sources.
      const known = ['listing details', ...context.documents.map((d) => d.name)];
      return {
        answer: answer.trim().slice(0, 2000),
        sources: Array.isArray(sources) ? known.filter((name) => sources.includes(name)) : [],
        unreadable: context.unreadable,
      };
    } catch (err) {
      this.logger.warn(`Ask AI failed: ${err instanceof Error ? err.message : String(err)}`);
      await this.data.finish(context.recordId, null).catch(() => undefined);
      throw new ServiceUnavailableException('The AI could not answer just now. Your question was not counted.');
    }
  }
}
