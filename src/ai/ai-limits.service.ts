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
  private askDay = '';
  private asked = 0;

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
