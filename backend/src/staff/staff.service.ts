import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { accessRemovedEmail, welcomeEmail } from '../mail/templates';
import { generatePassword, hashPassword } from '../common/utils/password';
import { requireEnv } from '../common/env';
import { CreateStaffDto } from './dto/create-staff.dto';

const ADMIN_ID = 'admin';
const publicFields = { id: true, name: true, email: true, role: true, verified: true, createdAt: true } as const;
/** Real staff: not the admin's own row, not removed. */
const activeStaff = { id: { not: ADMIN_ID }, removedAt: null };
const clearCode = { otpHash: null, otpExpiresAt: null, otpAttempts: 0, otpResentAt: null };

@Injectable()
export class StaffService implements OnModuleInit {
  private readonly logger = new Logger(StaffService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  /** The .env admin has a staff row (id "admin") so listings can record them; keep its name/email current. */
  async onModuleInit() {
    const email = requireEnv('ADMIN_EMAIL').toLowerCase();
    const name = this.config.get<string>('ADMIN_NAME')?.trim() || 'Admin';
    await this.prisma.staff.upsert({
      where: { id: ADMIN_ID },
      create: { id: ADMIN_ID, email, name, role: 'admin', verified: true, passwordHash: '!managed-in-env' },
      update: { email, name, role: 'admin', removedAt: null },
    });
  }

  list() {
    return this.prisma.staff.findMany({ where: activeStaff, select: publicFields, orderBy: { createdAt: 'desc' } });
  }

  async create(dto: CreateStaffDto) {
    if (dto.email === requireEnv('ADMIN_EMAIL').toLowerCase()) {
      throw new ConflictException('That email belongs to the admin account');
    }

    const password = dto.password ?? generatePassword();
    const passwordHash = await hashPassword(password);
    const role = dto.role ?? 'editor';
    const existing = await this.prisma.staff.findUnique({ where: { email: dto.email } });
    if (existing && !existing.removedAt) {
      throw new ConflictException('A staff member with this email already exists');
    }

    // Someone removed earlier is brought back on the same row, so their old listings stay linked to them.
    const staff = existing
      ? await this.prisma.staff.update({
          where: { id: existing.id },
          data: { name: dto.name, passwordHash, role, verified: false, removedAt: null, ...clearCode },
          select: publicFields,
        })
      : await this.prisma.staff.create({
          data: { name: dto.name, email: dto.email, passwordHash, role },
          select: publicFields,
        });

    // The account exists either way; report whether the welcome email went out so the admin can follow up.
    let emailSent = true;
    try {
      await this.mail.send(
        staff.email,
        welcomeEmail({ name: staff.name, email: staff.email, password, loginUrl: this.loginUrl() }),
      );
    } catch (err) {
      emailSent = false;
      this.logger.error(`Welcome email to ${staff.email} failed`, err instanceof Error ? err.stack : String(err));
    }
    return { staff, emailSent };
  }

  async setRole(id: string, role: 'editor' | 'reviewer') {
    await this.findActive(id);
    return {
      staff: await this.prisma.staff.update({ where: { id }, data: { role }, select: publicFields }),
    };
  }

  /**
   * Re-sends the welcome email to someone who hasn't signed in yet. Only the password hash is stored,
   * so this issues a fresh password; it replaces the old one only once the email has gone out.
   */
  async resendInvite(id: string) {
    const staff = await this.findActive(id);
    if (staff.verified) throw new BadRequestException('This staff member has already signed in');

    const password = generatePassword();
    const passwordHash = await hashPassword(password);
    try {
      await this.mail.send(
        staff.email,
        welcomeEmail({ name: staff.name, email: staff.email, password, loginUrl: this.loginUrl() }),
      );
    } catch (err) {
      this.logger.error(`Invite resend to ${staff.email} failed`, err instanceof Error ? err.stack : String(err));
      throw new BadGatewayException('Email could not be sent. The old password still works.');
    }

    await this.prisma.staff.update({ where: { id }, data: { passwordHash, ...clearCode } });
    return { message: `Invite re-sent to ${staff.email}` };
  }

  /**
   * Removes access. The row is kept (marked removed, password wiped) because listings and the audit log
   * point at it. Sessions are re-checked on every request, so the person is locked out immediately.
   */
  async remove(id: string) {
    const staff = await this.findActive(id);
    await this.prisma.staff.update({
      where: { id },
      data: { removedAt: new Date(), passwordHash: '!removed', verified: false, ...clearCode },
    });

    let emailSent = true;
    try {
      await this.mail.send(staff.email, accessRemovedEmail(staff));
    } catch (err) {
      emailSent = false;
      this.logger.error(`Removal email to ${staff.email} failed`, err instanceof Error ? err.stack : String(err));
    }
    return { emailSent };
  }

  private async findActive(id: string) {
    const staff = id === ADMIN_ID ? null : await this.prisma.staff.findFirst({ where: { id, removedAt: null } });
    if (!staff) throw new NotFoundException('Staff member not found');
    return staff;
  }

  private loginUrl() {
    const url = this.config.get<string>('ADMIN_PANEL_URL')?.trim() || 'http://localhost:3001';
    return `${url.replace(/\/$/, '')}/login`;
  }
}
