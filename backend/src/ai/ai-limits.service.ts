import { Injectable, ServiceUnavailableException } from '@nestjs/common';

/** Idaho's date, so "this month" means what the visitor means. */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Boise' }).format(new Date());

function limit(name: string, fallback: number) {
  const n = parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/**
 * Daily spending caps on top of each customer's own plan allowance. The counters live in memory,
 * so they reset when the server restarts.
 */
@Injectable()
export class AiLimitsService {
  private searchDay = '';
  private searchTotal = 0;
  private perVisitor = new Map<string, number>();
  private askDay = '';
  private asked = 0;

  /** One AI search: a cap for the whole site and one per visitor. */
  search(date: string, visitor: string) {
    if (date !== this.searchDay) {
      this.searchDay = date;
      this.searchTotal = 0;
      this.perVisitor = new Map();
    }
    const mine = this.perVisitor.get(visitor) ?? 0;
    if (this.searchTotal >= limit('AI_SEARCH_DAILY_LIMIT', 2000) || mine >= limit('AI_SEARCH_VISITOR_LIMIT', 100)) {
      throw new ServiceUnavailableException('AI search limit reached for today');
    }
    this.searchTotal += 1;
    this.perVisitor.set(visitor, mine + 1);
  }

  /** One property question or chat message, for the whole site. */
  ask(date: string) {
    if (date !== this.askDay) {
      this.askDay = date;
      this.asked = 0;
    }
    if (this.asked >= limit('AI_ASK_DAILY_LIMIT', 1000)) throw new ServiceUnavailableException('AI answers are used up for today');
    this.asked += 1;
  }
}
