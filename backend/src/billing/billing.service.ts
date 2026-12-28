import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import Stripe from 'stripe';
import { Account } from '../account/account.service';
import { PrismaService } from '../prisma/prisma.service';

/** Statuses that mean the customer currently has the plan. */
const LIVE_STATUSES = ['trialing', 'active', 'past_due', 'paid'];

const RECURRING = {
  month: { interval: 'month', interval_count: 1 },
  quarter: { interval: 'month', interval_count: 3 },
  year: { interval: 'year', interval_count: 1 },
} as const;

type PlanRow = NonNullable<Awaited<ReturnType<PrismaService['plan']['findUnique']>>>;

export type SubscriptionView = {
  id: string;
  status: string;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  recurring: boolean;
  plan: { id: string; name: string; slug: string };
};

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  private client: Stripe | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /** True once STRIPE_SECRET_KEY is set; the pricing page keeps working without it. */
  get enabled() {
    return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  }

  private get stripe(): Stripe {
    const key = process.env.STRIPE_SECRET_KEY?.trim();
    if (!key) throw new ServiceUnavailableException('Online payments are not set up yet. Please try again later.');
    return (this.client ??= new Stripe(key));
  }

  private get frontendUrl() {
    return (process.env.FRONTEND_URL?.trim() || 'http://localhost:3000').replace(/\/$/, '');
  }

  // ---- checkout -----------------------------------------------------------------------------------------

  async checkout(account: Account, planId: string) {
    const plan = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!plan || plan.status !== 'active') throw new NotFoundException('That plan is not available.');

    const current = await this.current(account.id);
    if (current) {
      throw new ConflictException(
        `You already have the ${current.plan.name} plan. Use "Manage billing" to change or cancel it.`,
      );
    }

    const customer = await this.ensureCustomer(account);
    const price = await this.ensurePrice(plan);
    const recurring = plan.interval !== 'one_time';
    const metadata = { userId: account.id, planId: plan.id };

    const session = await this.stripe.checkout.sessions.create({
      mode: recurring ? 'subscription' : 'payment',
      customer,
      client_reference_id: account.id,
      line_items: [{ price, quantity: 1 }],
      metadata,
      ...(recurring
        ? {
            payment_method_collection: 'if_required' as const,
            subscription_data: {
              metadata,
              ...(plan.trialDays > 0 ? { trial_period_days: plan.trialDays } : {}),
            },
          }
        : { payment_intent_data: { metadata } }),
      success_url: `${this.frontendUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${this.frontendUrl}/pricing?checkout=cancelled`,
    });
    if (!session.url) throw new BadRequestException('Stripe did not return a checkout page.');
    return { url: session.url };
  }

  /**
   * Called from the success page so the purchase shows up straight away, even when the webhook hasn't
   * arrived (or isn't reachable, as on a laptop without the Stripe CLI). The webhook does the same sync.
   */
  async confirm(account: Account, sessionId: string) {
    let session: Stripe.Checkout.Session;
    try {
      session = await this.stripe.checkout.sessions.retrieve(sessionId);
    } catch {
      throw new NotFoundException('Checkout session not found.');
    }
    if (session.client_reference_id !== account.id) throw new NotFoundException('Checkout session not found.');
    if (session.status === 'complete') await this.recordSession(session);
    return { status: session.status, subscription: await this.current(account.id) };
  }

  async portal(account: Account) {
    const user = await this.prisma.user.findUnique({ where: { id: account.id }, select: { stripeCustomerId: true } });
    if (!user?.stripeCustomerId) throw new BadRequestException('You have no billing history yet.');
    try {
      const session = await this.stripe.billingPortal.sessions.create({
        customer: user.stripeCustomerId,
        return_url: `${this.frontendUrl}/pricing`,
      });
      return { url: session.url };
    } catch (err) {
      this.logger.warn(`Billing portal failed: ${(err as Error).message}`);
      throw new ServiceUnavailableException(
        'The billing portal is not enabled yet. In the Stripe dashboard (test mode) open Settings > Billing > Customer portal and save it.',
      );
    }
  }

  // ---- reading ------------------------------------------------------------------------------------------

  async current(userId: string): Promise<SubscriptionView | null> {
    const row = await this.prisma.subscription.findFirst({
      where: { userId, status: { in: LIVE_STATUSES } },
      orderBy: { createdAt: 'desc' },
      include: { plan: { select: { id: true, name: true, slug: true } } },
    });
    if (!row) return null;
    return {
      id: row.id,
      status: row.status,
      currentPeriodEnd: row.currentPeriodEnd,
      cancelAtPeriodEnd: row.cancelAtPeriodEnd,
      recurring: Boolean(row.stripeSubscriptionId),
      plan: row.plan,
    };
  }

  // ---- Stripe objects -----------------------------------------------------------------------------------

  private async ensureCustomer(account: Account) {
    const user = await this.prisma.user.findUnique({ where: { id: account.id }, select: { stripeCustomerId: true } });
    if (user?.stripeCustomerId) return user.stripeCustomerId;
    const customer = await this.stripe.customers.create({
      email: account.email,
      name: account.name,
      metadata: { userId: account.id },
    });
    await this.prisma.user.update({ where: { id: account.id }, data: { stripeCustomerId: customer.id } });
    return customer.id;
  }

  /** Makes sure Stripe has a product and a price matching the plan as it is now, and returns the price id. */
  private async ensurePrice(plan: PlanRow) {
    const key = `${plan.priceAmount}|${plan.currency.toLowerCase()}|${plan.interval}`;
    if (plan.stripePriceId && plan.stripePriceKey === key) return plan.stripePriceId;

    let productId = plan.stripeProductId;
    const productFields = { name: plan.name, ...(plan.tagline ? { description: plan.tagline } : {}) };
    if (productId) await this.stripe.products.update(productId, productFields);
    else productId = (await this.stripe.products.create({ ...productFields, metadata: { planId: plan.id } })).id;

    const price = await this.stripe.prices.create({
      product: productId,
      unit_amount: plan.priceAmount,
      currency: plan.currency.toLowerCase(),
      ...(plan.interval !== 'one_time' ? { recurring: RECURRING[plan.interval] } : {}),
      metadata: { planId: plan.id },
    });
    // Stripe prices can't be edited; retire the old one so the dashboard doesn't fill with stale prices.
    if (plan.stripePriceId) await this.stripe.prices.update(plan.stripePriceId, { active: false }).catch(() => undefined);

    await this.prisma.plan.update({
      where: { id: plan.id },
      data: { stripeProductId: productId, stripePriceId: price.id, stripePriceKey: key },
    });
    return price.id;
  }

  // ---- syncing Stripe -> database -----------------------------------------------------------------------

  /** A finished checkout: store the subscription (or the one-time payment) it created. */
  async recordSession(session: Stripe.Checkout.Session) {
    const userId = session.client_reference_id ?? session.metadata?.userId;
    const planId = session.metadata?.planId;
    if (!userId || !planId) return;

    if (session.mode === 'subscription' && session.subscription) {
      const id = typeof session.subscription === 'string' ? session.subscription : session.subscription.id;
      await this.syncSubscription(await this.stripe.subscriptions.retrieve(id), { userId, planId, sessionId: session.id });
    } else if (session.mode === 'payment' && session.payment_status === 'paid') {
      await this.prisma.subscription.upsert({
        where: { stripeSessionId: session.id },
        create: { userId, planId, stripeSessionId: session.id, status: 'paid' },
        update: { status: 'paid' },
      });
    }
  }

  async syncSubscription(sub: Stripe.Subscription, hint?: { userId?: string; planId?: string; sessionId?: string }) {
    const existing = await this.prisma.subscription.findUnique({ where: { stripeSubscriptionId: sub.id } });
    const userId = hint?.userId ?? sub.metadata?.userId ?? existing?.userId;
    const planId = hint?.planId ?? sub.metadata?.planId ?? existing?.planId;
    if (!userId || !planId) {
      this.logger.warn(`Subscription ${sub.id} has no user/plan metadata; ignoring.`);
      return;
    }
    const item = sub.items.data[0];
    const data = {
      status: sub.status,
      currentPeriodStart: item?.current_period_start ? new Date(item.current_period_start * 1000) : null,
      currentPeriodEnd: item?.current_period_end ? new Date(item.current_period_end * 1000) : null,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    };
    await this.prisma.subscription.upsert({
      where: { stripeSubscriptionId: sub.id },
      create: { userId, planId, stripeSubscriptionId: sub.id, stripeSessionId: hint?.sessionId ?? null, ...data },
      update: data,
    });
  }

  // ---- webhook ------------------------------------------------------------------------------------------

  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!secret) throw new ServiceUnavailableException('STRIPE_WEBHOOK_SECRET is not set.');
    if (!rawBody || !signature) throw new BadRequestException('Missing signature.');

    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, secret);
    } catch {
      throw new BadRequestException('Invalid signature.');
    }

    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await this.recordSession(event.data.object);
        break;
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await this.syncSubscription(event.data.object);
        break;
      default:
        break;
    }
    return { received: true };
  }
}
