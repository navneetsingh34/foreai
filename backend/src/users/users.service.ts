import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, Staff, User } from '@prisma/client';
import { AssistantService } from '../assistant/assistant.service';
import { MailService } from '../mail/mail.service';
import { accountReactivatedEmail, accountSuspendedEmail, passwordResetPromptEmail, Email } from '../mail/templates';
import { PrismaService } from '../prisma/prisma.service';
import { SuspendUserDto, UpdateUserDto } from './dto/users.dto';

type Actor = { id: string };
type Row = User & { suspendedBy: Pick<Staff, 'id' | 'name'> | null };

export type UserStatus = 'active' | 'unverified' | 'suspended';
export const USER_STATUSES: UserStatus[] = ['active', 'unverified', 'suspended'];
export const USER_SORTS = ['newest', 'name', 'last_login'] as const;

export interface UserQuery {
  q?: string;
  status?: UserStatus;
  sort: (typeof USER_SORTS)[number];
  page: number;
  pageSize: number;
}

const live = { deletedAt: null } satisfies Prisma.UserWhereInput;
const withStaff = { suspendedBy: { select: { id: true, name: true } } } as const;
const clearCode = { otpHash: null, otpPurpose: null, otpExpiresAt: null, otpAttempts: 0, otpResentAt: null };

const statusOf = (u: User): UserStatus => (u.suspendedAt ? 'suspended' : u.verified ? 'active' : 'unverified');

/** Never includes the password hash, codes or Google id, only whether they exist. */
function toView(u: Row) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    verified: u.verified,
    status: statusOf(u),
    hasPassword: u.passwordHash !== null,
    hasGoogle: u.googleId !== null,
    lastLoginAt: u.lastLoginAt,
    suspendedAt: u.suspendedAt,
    suspendedReason: u.suspendedReason,
    suspendedBy: u.suspendedBy,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly assistant: AssistantService,
  ) {}

  private get siteUrl() {
    return (this.config.get<string>('FRONTEND_URL')?.trim() || 'http://localhost:3000').replace(/\/$/, '');
  }

  async list(q: UserQuery) {
    const search = q.q?.trim();
    const where: Prisma.UserWhereInput = {
      ...live,
      ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }] } : {}),
      ...(q.status === 'suspended' ? { suspendedAt: { not: null } } : {}),
      ...(q.status === 'unverified' ? { suspendedAt: null, verified: false } : {}),
      ...(q.status === 'active' ? { suspendedAt: null, verified: true } : {}),
    };
    const orderBy: Prisma.UserOrderByWithRelationInput[] =
      q.sort === 'name'
        ? [{ name: 'asc' }]
        : q.sort === 'last_login'
          ? [{ lastLoginAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }]
          : [{ createdAt: 'desc' }];

    const [rows, total, counts] = await Promise.all([
      this.prisma.user.findMany({ where, orderBy, include: withStaff, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      this.prisma.user.count({ where }),
      this.counts(),
    ]);
    return { users: rows.map(toView), total, page: q.page, pageSize: q.pageSize, counts };
  }

  /** Whole-table numbers for the filter tabs, ignoring the current search. */
  private async counts() {
    const [total, suspended, unverified] = await Promise.all([
      this.prisma.user.count({ where: live }),
      this.prisma.user.count({ where: { ...live, suspendedAt: { not: null } } }),
      this.prisma.user.count({ where: { ...live, suspendedAt: null, verified: false } }),
    ]);
    return { total, suspended, unverified, active: total - suspended - unverified };
  }

  async get(id: string) {
    const user = await this.find(id);
    const logs = await this.prisma.auditLog.findMany({
      where: { entity: 'user', entityId: id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { user: { select: { name: true } } },
    });
    const subscriptions = await this.prisma.subscription.findMany({
      where: { userId: id },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { plan: { select: { name: true, priceAmount: true, currency: true, interval: true } } },
    });
    return {
      user: toView(user),
      aiUsage: await this.assistant.usage(id),
      subscriptions: subscriptions.map((s) => ({
        id: s.id,
        status: s.status,
        planName: s.plan.name,
        priceAmount: s.plan.priceAmount,
        currency: s.plan.currency,
        interval: s.plan.interval,
        currentPeriodEnd: s.currentPeriodEnd,
        cancelAtPeriodEnd: s.cancelAtPeriodEnd,
        recurring: Boolean(s.stripeSubscriptionId),
        createdAt: s.createdAt,
      })),
      history: logs.map((l) => ({
        id: String(l.id),
        action: l.action,
        by: l.user?.name ?? 'System',
        detail: (l.diff as { reason?: string } | null)?.reason ?? null,
        createdAt: l.createdAt,
      })),
    };
  }

  async update(id: string, dto: UpdateUserDto, actor: Actor) {
    const before = await this.find(id);
    const emailChanged = dto.email !== undefined && dto.email !== before.email;
    const data: Prisma.UserUpdateInput = {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      // A new address has to be confirmed again, and a Google link to the old one no longer applies.
      ...(emailChanged ? { email: dto.email, verified: false, googleId: null, ...clearCode } : {}),
    };
    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.user.update({ where: { id }, data, include: withStaff });
        await this.audit(tx, actor, 'update', id, {
          before: { name: before.name, email: before.email },
          after: { name: updated.name, email: updated.email },
        });
        return updated;
      });
      return { user: toView(user), emailChanged };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('Another account already uses that email');
      }
      throw err;
    }
  }

  async suspend(id: string, dto: SuspendUserDto, actor: Actor) {
    const before = await this.find(id);
    if (before.suspendedAt) throw new ConflictException('This account is already suspended');
    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: { suspendedAt: new Date(), suspendedReason: dto.reason, suspendedById: actor.id },
        include: withStaff,
      });
      await this.audit(tx, actor, 'suspend', id, { reason: dto.reason, notified: dto.notify === true });
      return updated;
    });
    const emailSent = dto.notify ? await this.tryMail(user.email, accountSuspendedEmail({ name: user.name, reason: dto.reason })) : null;
    return { user: toView(user), emailSent };
  }

  async reactivate(id: string, actor: Actor) {
    const before = await this.find(id);
    if (!before.suspendedAt) throw new ConflictException('This account is not suspended');
    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: { suspendedAt: null, suspendedReason: null, suspendedById: null },
        include: withStaff,
      });
      await this.audit(tx, actor, 'reactivate', id, { previousReason: before.suspendedReason });
      return updated;
    });
    const emailSent = await this.tryMail(user.email, accountReactivatedEmail({ name: user.name, loginUrl: `${this.siteUrl}/login` }));
    return { user: toView(user), emailSent };
  }

  /** For someone who can't receive the sign-up code: the admin vouches for the address. */
  async verifyEmail(id: string, actor: Actor) {
    const before = await this.find(id);
    if (before.verified) throw new ConflictException('This email is already confirmed');
    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({ where: { id }, data: { verified: true, ...clearCode }, include: withStaff });
      await this.audit(tx, actor, 'verify_email', id, null);
      return updated;
    });
    return { user: toView(user) };
  }

  /** The customer sets their own password; the admin never sees or chooses it. */
  async sendPasswordReset(id: string, actor: Actor) {
    const user = await this.find(id);
    const resetUrl = `${this.siteUrl}/forgot-password?email=${encodeURIComponent(user.email)}`;
    const emailSent = await this.tryMail(user.email, passwordResetPromptEmail({ name: user.name, resetUrl }));
    await this.prisma.$transaction((tx) => this.audit(tx, actor, 'send_reset', id, { emailSent }));
    return { emailSent };
  }

  /**
   * Soft delete: the row stays so the audit trail keeps pointing at something, but the email is freed,
   * the password and Google link are dropped, and live sessions stop working.
   */
  async remove(id: string, actor: Actor) {
    const before = await this.find(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          email: `deleted-${id}@removed.invalid`,
          passwordHash: null,
          googleId: null,
          verified: false,
          ...clearCode,
        },
      });
      // Chats can hold personal details, so they go with the account.
      await tx.chatConversation.deleteMany({ where: { userId: id } });
      await this.audit(tx, actor, 'delete', id, { name: before.name, email: before.email });
    });
    return { deleted: true };
  }

  private async find(id: string): Promise<Row> {
    const user = await this.prisma.user.findFirst({ where: { id, ...live }, include: withStaff });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private async tryMail(to: string, email: Email) {
    try {
      await this.mail.send(to, email);
      return true;
    } catch (err) {
      this.logger.warn(`Email to ${to} failed: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }

  private audit(tx: Prisma.TransactionClient, actor: Actor, action: string, entityId: string, diff: unknown) {
    return tx.auditLog.create({
      data: {
        userId: actor.id,
        action,
        entity: 'user',
        entityId,
        diff: diff === null ? Prisma.DbNull : (JSON.parse(JSON.stringify(diff)) as Prisma.InputJsonValue),
      },
    });
  }
}
