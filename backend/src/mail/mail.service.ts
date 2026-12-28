import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';
import { Email } from './templates';

/**
 * Sends mail one of three ways, first match wins:
 *  1. BREVO_API_KEY set: Brevo's web API over HTTPS. Use this on hosts that block SMTP ports (Render's free plan does).
 *  2. SMTP_HOST set: SMTP (e.g. Gmail with an app password).
 *  3. Neither: the email is printed to the console, so local development works without credentials.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;
  private readonly brevoKey: string | undefined;

  constructor(config: ConfigService) {
    this.brevoKey = config.get<string>('BREVO_API_KEY')?.trim() || undefined;
    const host = config.get<string>('SMTP_HOST')?.trim();
    const user = config.get<string>('SMTP_USER')?.trim();
    const port = parseInt(config.get<string>('SMTP_PORT') || '465', 10);
    this.from = config.get<string>('MAIL_FROM')?.trim() || user || 'FOREAI <no-reply@foreai.in>';
    this.transporter = host
      ? nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          // Gmail shows app passwords with spaces; strip them.
          auth: { user, pass: config.get<string>('SMTP_PASS')?.replace(/\s/g, '') },
        })
      : null;
  }

  async send(to: string, { subject, text, html }: Email) {
    if (this.brevoKey) return this.sendViaBrevo(to, { subject, text, html });
    if (!this.transporter) {
      this.logger.warn(`SMTP not configured, email not sent.\nTo: ${to}\nSubject: ${subject}\n\n${text}`);
      return;
    }
    await this.transporter.sendMail({ from: this.from, to, subject, text, html });
  }

  /** "Name <a@b.c>" or "a@b.c" -> { name, email } for Brevo. */
  private sender() {
    const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(this.from);
    return m ? { name: m[1].replace(/^"|"$/g, '') || undefined, email: m[2] } : { email: this.from.trim() };
  }

  private async sendViaBrevo(to: string, { subject, text, html }: Email) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': this.brevoKey!, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: this.sender(), to: [{ email: to }], subject, textContent: text, htmlContent: html }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 300);
      this.logger.error(`Brevo refused the email (${res.status}): ${detail}`);
      throw new Error(`Email provider error ${res.status}`);
    }
  }
}
