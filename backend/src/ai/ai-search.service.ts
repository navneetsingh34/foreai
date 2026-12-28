import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { AiLimitsService, today } from './ai-limits.service';
import { DeepseekService } from './deepseek.service';
import { cleanResult, type AiSearchResult } from './filters';
import { SYSTEM_PROMPT, userMessage } from './search-prompt';

const CACHE_SIZE = 500;

/**
 * Sentence -> filters. Any failure is a 503, and the website then falls back to its word-matching rules.
 * Repeated sentences are cached (in memory) so they cost nothing.
 */
@Injectable()
export class AiSearchService {
  private readonly logger = new Logger(AiSearchService.name);
  private readonly cache = new Map<string, AiSearchResult>();

  constructor(
    private readonly model: DeepseekService,
    private readonly limits: AiLimitsService,
  ) {}

  async search(sentence: string, visitor: string): Promise<AiSearchResult> {
    if (!this.model.isConfigured()) throw new ServiceUnavailableException('AI search is not set up');

    const date = today();
    const text = sentence.trim().replace(/\s+/g, ' ');
    const key = `${date}|${text.toLowerCase()}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    this.limits.search(date, visitor);
    try {
      const reply = await this.model.askModel(SYSTEM_PROMPT, userMessage(text, date));
      const result = cleanResult(reply.json);
      // Counts and filters only: the sentence itself may contain something personal.
      this.logger.log(`search: ${reply.inputTokens}+${reply.outputTokens} tokens, filters ${JSON.stringify(result.filters)}`);
      this.cache.set(key, result);
      if (this.cache.size > CACHE_SIZE) this.cache.delete(this.cache.keys().next().value!);
      return result;
    } catch (err) {
      this.logger.warn(`AI search failed: ${err instanceof Error ? err.message : String(err)}`);
      throw new ServiceUnavailableException('AI search is unavailable');
    }
  }
}
