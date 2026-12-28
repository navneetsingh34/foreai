import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Statuses in which the customer's plan allowance applies (matches billing). */
const LIVE_STATUSES = ['trialing', 'active', 'past_due', 'paid'];
const DEFAULT_FREE_MESSAGES = 5;
const FREE_KEY = 'ai.free';

type Db = Prisma.TransactionClient | PrismaService;

/** null = unlimited. */
export type Allowance = { messages: number | null; tokens: number | null };

export type AiUsageView = {
  used: number;
  limit: number | null;
  remaining: number | null;
  tokensUsed: number;
  tokenLimit: number | null;
  tokensRemaining: number | null;
  /** Which limit has been reached, if any. */
  blockedBy: 'messages' | 'tokens' | null;
  /** Name of the plan the allowance comes from; null on the free allowance. */
  plan: string | null;
  periodStart: Date;
  periodEnd: Date;
};

/**
 * How much the AI assistant a customer may use. Subscribers get their plan's allowance for the current billing
 * period; everyone else gets the free allowance (admin-editable, per calendar month). An allowance can limit
 * messages, tokens, or both: reaching either one blocks the assistant until the period resets.
 * Every message is a row in ai_usage (with the plan it was sent under), so there's a full record of usage.
 */
@Injectable()
export class AssistantService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- the free allowance (set by admins) ---------------------------------------------------------------

  async freeAllowance(db: Db = this.prisma): Promise<Allowance> {
    const row = await db.appSetting.findUnique({ where: { key: FREE_KEY } });
    if (row && typeof row.value === 'object' && row.value !== null && !Array.isArray(row.value)) {
      const v = row.value as { messages?: number | null; tokens?: number | null };
      return { messages: v.messages ?? null, tokens: v.tokens ?? null };
    }
    const env = parseInt(process.env.AI_FREE_MESSAGES ?? '', 10);
    return { messages: Number.isFinite(env) && env >= 0 ? env : DEFAULT_FREE_MESSAGES, tokens: null };
  }

  async setFreeAllowance(a: Allowance, actorId: string) {
    const before = await this.freeAllowance();
    await this.prisma.$transaction([
      this.prisma.appSetting.upsert({
        where: { key: FREE_KEY },
        create: { key: FREE_KEY, value: a },
        update: { value: a },
      }),
      this.prisma.auditLog.create({
        data: { userId: actorId, action: 'update', entity: 'settings', entityId: FREE_KEY, diff: { before, after: a } },
      }),
    ]);
    return a;
  }

  // ---- reading a customer's usage -----------------------------------------------------------------------

  async usage(userId: string, db: Db = this.prisma): Promise<AiUsageView> {
    const now = new Date();
    const sub = await db.subscription.findFirst({
      where: { userId, status: { in: LIVE_STATUSES } },
      orderBy: { createdAt: 'desc' },
      include: { plan: { select: { name: true, aiMessagesPerMonth: true, aiTokensPerMonth: true } } },
    });

    // A recurring plan resets on its own renewal date; one-time plans and free users reset each calendar month.
    const month = {
      start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
      end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
    };
    const inPeriod = sub?.currentPeriodStart && sub.currentPeriodEnd && sub.currentPeriodStart <= now && now < sub.currentPeriodEnd;
    const period = inPeriod ? { start: sub.currentPeriodStart!, end: sub.currentPeriodEnd! } : month;

    const allowance: Allowance = sub
      ? { messages: sub.plan.aiMessagesPerMonth, tokens: sub.plan.aiTokensPerMonth }
      : await this.freeAllowance(db);

    const where = { userId, createdAt: { gte: period.start, lt: period.end } };
    const [used, sums] = await Promise.all([
      db.aiUsage.count({ where }),
      db.aiUsage.aggregate({ where, _sum: { inputTokens: true, outputTokens: true } }),
    ]);
    const tokensUsed = (sums._sum.inputTokens ?? 0) + (sums._sum.outputTokens ?? 0);

    const remaining = allowance.messages === null ? null : Math.max(0, allowance.messages - used);
    const tokensRemaining = allowance.tokens === null ? null : Math.max(0, allowance.tokens - tokensUsed);
    return {
      used,
      limit: allowance.messages,
      remaining,
      tokensUsed,
      tokenLimit: allowance.tokens,
      tokensRemaining,
      blockedBy: remaining === 0 ? 'messages' : tokensRemaining === 0 ? 'tokens' : null,
      plan: sub?.plan.name ?? null,
      periodStart: period.start,
      periodEnd: period.end,
    };
  }

  // ---- counting a message -------------------------------------------------------------------------------

  /**
   * Counts one assistant message, or refuses with 402 when the allowance is spent. Call it before answering, then
   * `recordTokens` with the model's token counts once it has replied. A message that starts under the token limit
   * may finish a little over it, which the next message then hits.
   */
  async consume(userId: string) {
    return this.prisma.$transaction(async (tx) => {
      // One message at a time per customer, so two quick requests can't both slip under the limit.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
      const before = await this.usage(userId, tx);
      if (before.blockedBy) throw this.limitError(before);
      const row = await tx.aiUsage.create({ data: { userId, planName: before.plan } });
      return { recordId: row.id, usage: await this.usage(userId, tx) };
    });
  }

  /** Adds the real token counts to a message once the AI has answered. */
  async recordTokens(recordId: string, tokens: { input: number; output: number }) {
    await this.prisma.aiUsage.update({
      where: { id: recordId },
      data: { inputTokens: Math.max(0, tokens.input), outputTokens: Math.max(0, tokens.output) },
    });
  }

  private limitError(u: AiUsageView) {
    const resets = u.periodEnd.toLocaleDateString('en-US', { dateStyle: 'medium' });
    const what = u.blockedBy === 'tokens' ? 'AI usage' : 'AI messages';
    const message = u.plan
      ? `You've used all the ${what} included in your ${u.plan} plan. It resets on ${resets}.`
      : `You've used your free ${what} for this month. It resets on ${resets}.`;
    return new HttpException({ statusCode: HttpStatus.PAYMENT_REQUIRED, error: 'ai_limit_reached', message }, HttpStatus.PAYMENT_REQUIRED);
  }

  // ---- admin reporting ----------------------------------------------------------------------------------

  async overview() {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const sinceMonth = { createdAt: { gte: monthStart } };

    const [month, all, byUser, recent, free] = await Promise.all([
      this.prisma.aiUsage.aggregate({ where: sinceMonth, _count: true, _sum: { inputTokens: true, outputTokens: true } }),
      this.prisma.aiUsage.aggregate({ _count: true, _sum: { inputTokens: true, outputTokens: true } }),
      this.prisma.aiUsage.groupBy({
        by: ['userId'],
        where: sinceMonth,
        _count: true,
        _sum: { inputTokens: true, outputTokens: true },
        orderBy: { _count: { userId: 'desc' } },
        take: 10,
      }),
      this.prisma.aiUsage.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { user: { select: { name: true, email: true } } },
      }),
      this.freeAllowance(),
    ]);

    const users = await this.prisma.user.findMany({
      where: { id: { in: byUser.map((r) => r.userId) } },
      select: { id: true, name: true, email: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    const tokens = (s: { inputTokens: number | null; outputTokens: number | null }) => (s.inputTokens ?? 0) + (s.outputTokens ?? 0);
    const activeUsers = await this.prisma.aiUsage.findMany({ where: sinceMonth, distinct: ['userId'], select: { userId: true } });

    return {
      free,
      month: { messages: month._count, tokens: tokens(month._sum), activeUsers: activeUsers.length, since: monthStart },
      allTime: { messages: all._count, tokens: tokens(all._sum) },
      topUsers: byUser.map((r) => ({
        userId: r.userId,
        name: byId.get(r.userId)?.name ?? 'Unknown',
        email: byId.get(r.userId)?.email ?? '',
        messages: r._count,
        tokens: tokens(r._sum),
      })),
      recent: recent.map((r) => ({
        id: r.id,
        name: r.user.name,
        email: r.user.email,
        plan: r.planName,
        tokens: r.inputTokens + r.outputTokens,
        createdAt: r.createdAt,
      })),
    };
  }
}
