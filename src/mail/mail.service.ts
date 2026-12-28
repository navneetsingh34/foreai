import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';
import { Email } from './templates';

/**
 * Sends mail over SMTP (e.g. Gmail with an app password). When SMTP_HOST is not set,
 * emails are printed to the console instead so local development works without credentials.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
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
    if (!this.transporter) {
      this.logger.warn(`SMTP not configured, email not sent.\nTo: ${to}\nSubject: ${subject}\n\n${text}`);
      return;
    }
    await this.transporter.sendMail({ from: this.from, to, subject, text, html });
  }
}
