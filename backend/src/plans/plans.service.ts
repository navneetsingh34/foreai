import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Plan, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlanDto, UpdatePlanDto } from './dto/plan.dto';

type Actor = { id: string };

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

const toView = (p: Plan) => ({ ...p, features: Array.isArray(p.features) ? (p.features as string[]) : [] });

@Injectable()
export class PlansService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const plans = await this.prisma.plan.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
    return plans.map(toView);
  }

  async create(dto: CreatePlanDto, actor: Actor) {
    const slug = dto.slug ?? (slugify(dto.name) || 'plan');
    try {
      const plan = await this.prisma.$transaction(async (tx) => {
        const created = await tx.plan.create({
          data: {
            name: dto.name,
            slug,
            tagline: dto.tagline ?? null,
            priceAmount: dto.priceAmount,
            currency: dto.currency ?? 'USD',
            interval: dto.interval ?? 'month',
            trialDays: dto.trialDays ?? 0,
            aiMessagesPerMonth: dto.aiMessagesPerMonth ?? null,
            aiTokensPerMonth: dto.aiTokensPerMonth ?? null,
            features: dto.features ?? [],
            badge: dto.badge ?? null,
            ctaLabel: dto.ctaLabel ?? null,
            status: dto.status ?? 'draft',
            sortOrder: dto.sortOrder ?? 0,
          },
        });
        await this.audit(tx, actor, 'create', created.id, toView(created));
        return created;
      });
      return { plan: toView(plan) };
    } catch (err) {
      throw this.mapError(err);
    }
  }

  async update(id: string, dto: UpdatePlanDto, actor: Actor) {
    const before = await this.prisma.plan.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Plan not found');
    try {
      const plan = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.plan.update({ where: { id }, data: { ...dto } });
        await this.audit(tx, actor, 'update', id, { before: toView(before), after: toView(updated) });
        return updated;
      });
      return { plan: toView(plan) };
    } catch (err) {
      throw this.mapError(err);
    }
  }

  /** Active plans are live on the public site, so they must be archived or moved to draft first. */
  async remove(id: string, actor: Actor) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('Plan not found');
    if (plan.status === 'active') {
      throw new ConflictException('This plan is live. Archive it or move it back to draft before deleting.');
    }
    if (await this.prisma.subscription.count({ where: { planId: id } })) {
      throw new ConflictException('Customers have purchased this plan, so it can’t be deleted. Archive it instead.');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.plan.delete({ where: { id } });
      await this.audit(tx, actor, 'delete', id, toView(plan));
    });
    return { deleted: true };
  }

  private audit(tx: Prisma.TransactionClient, actor: Actor, action: string, entityId: string, diff: unknown) {
    return tx.auditLog.create({
      data: { userId: actor.id, action, entity: 'plan', entityId, diff: JSON.parse(JSON.stringify(diff)) as Prisma.InputJsonValue },
    });
  }

  private mapError(err: unknown) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return new ConflictException('Another plan already uses that slug');
    }
    return err;
  }
}
