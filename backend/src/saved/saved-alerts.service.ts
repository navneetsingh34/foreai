import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../mail/mail.service';
import { savedListingSoldEmail } from '../mail/templates';
import { PrismaService } from '../prisma/prisma.service';

/** How often to look for newly sold listings that someone saved. */
const EVERY_MS = 60_000;
/** One sweep never sends more than this, so a bulk status change can't flood the mail server. */
const MAX_PER_SWEEP = 200;

/**
 * Emails customers when a listing they saved is sold.
 *
 * It looks at the database instead of listening for status changes, so it catches every way a listing can become
 * sold: the admin panel, the daily Pioneer sync, or a direct fix. A row in saved_listing_notices is written BEFORE
 * the email is sent (the primary key makes that a lock), and removed again if sending fails, so each person gets
 * at most one email per listing, even with two servers running.
 */
@Injectable()
export class SavedAlertsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(SavedAlertsService.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  private readonly siteUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    this.siteUrl = (config.get<string>('FRONTEND_URL') || 'http://localhost:3000').replace(/\/$/, '');
  }

  onApplicationBootstrap() {
    // Off in tests and one-off scripts that open the app without serving it.
    if (process.env.SAVED_ALERTS === 'off') return;
    this.timer = setInterval(() => void this.sweep().catch((e) => this.logger.error(`Sweep failed: ${e.message}`)), EVERY_MS);
    this.timer.unref();
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Sends every email that is due. Returns how many were sent. */
  async sweep(): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    try {
      // Someone still in good standing saved a listing that is now sold, and has not been told yet.
      // One row per person per listing, even if it sits in several of their collections.
      const due = await this.prisma.$queryRaw<
        { user_id: string; name: string; email: string; email_alerts: boolean; listing_id: string; address_street: string | null; city: string | null; state: string }[]
      >`
        SELECT DISTINCT u."id" AS user_id, u."name", u."email", u."emailAlerts" AS email_alerts, l."id" AS listing_id, p."address_street", p."city", p."state"
        FROM "saved_listings" sl
        JOIN "collections" c ON c."id" = sl."collection_id"
        JOIN "User" u ON u."id" = c."user_id"
        JOIN "listings" l ON l."id" = sl."listing_id"
        JOIN "properties" p ON p."id" = l."property_id"
        WHERE l."status" = 'sold' AND l."published" = true AND l."deleted_at" IS NULL AND p."deleted_at" IS NULL
          AND u."deletedAt" IS NULL AND u."suspendedAt" IS NULL AND u."verified" = true
          AND NOT EXISTS (
            SELECT 1 FROM "saved_listing_notices" n
            WHERE n."user_id" = u."id" AND n."listing_id" = l."id" AND n."status" = 'sold'
          )
        LIMIT ${MAX_PER_SWEEP}`;

      let sent = 0;
      for (const r of due) {
        const where = { userId: r.user_id, listingId: r.listing_id, status: 'sold' };
        // Claim it first: if this insert does nothing, someone else already handled it.
        const claimed = await this.prisma.savedListingNotice.createMany({ data: where, skipDuplicates: true });
        if (!claimed.count) continue;
        // Switched off on their profile: record it as handled so turning alerts back on doesn't bring old news.
        if (!r.email_alerts) continue;
        try {
          await this.mail.send(
            r.email,
            savedListingSoldEmail({
              name: r.name,
              address: r.address_street?.trim() || 'A property you saved',
              place: [r.city, r.state].filter(Boolean).join(', '),
              listingUrl: `${this.siteUrl}/property/${r.listing_id}`,
              savedUrl: `${this.siteUrl}/profile`,
            }),
          );
          sent++;
        } catch (e) {
          // Let the next sweep try again.
          await this.prisma.savedListingNotice.delete({ where: { userId_listingId_status: where } }).catch(() => undefined);
          this.logger.warn(`Could not email a saved-listing alert: ${(e as Error).message}`);
        }
      }
      if (sent) this.logger.log(`Sent ${sent} "saved listing sold" email(s)`);
      return sent;
    } finally {
      this.running = false;
    }
  }
}
