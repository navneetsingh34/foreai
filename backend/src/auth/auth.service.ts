import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Staff } from '@prisma/client';
import { requireEnv, requireJwtSecret } from '../common/env';
import { AdminUser } from '../common/types/request-user.interface';
import { generateOtp, hashOtp, hashPassword, safeEqual, verifyPassword } from '../common/utils/password';
import { assertResendAllowed } from '../common/utils/resend-cooldown';
import { MailService } from '../mail/mail.service';
import { otpEmail } from '../mail/templates';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';

export interface JwtPayload {
  sub: string;
  email: string;
  role: AdminUser['role'];
}

interface OtpChallengePayload {
  sub: string;
  typ: 'otp';
}

const ADMIN_ID = 'admin';
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

type LoginResult =
  | { otpRequired: false; user: AdminUser; tokens: { accessToken: string; refreshToken: string } }
  | { otpRequired: true; challenge: string; email: string };

/**
 * Two kinds of account:
 * - the admin, from ADMIN_EMAIL / ADMIN_PASSWORD (only one who can create staff);
 * - staff, stored in the database. A staff member's first sign-in needs an emailed OTP; once
 *   verified, later sign-ins are password-only.
 * Sessions are stateless JWTs; every request re-checks the account still exists.
 */
@Injectable()
export class AuthService {
  // Compared against when the email is unknown, so response time doesn't reveal which emails exist.
  private readonly dummyHash = hashPassword('dummy-password-for-timing');

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  async login(dto: LoginDto): Promise<LoginResult> {
    const email = dto.email.trim().toLowerCase();

    if (email === this.adminEmail()) {
      if (!safeEqual(dto.password, requireEnv('ADMIN_PASSWORD'))) throw this.invalidCredentials();
      return { otpRequired: false, ...(await this.issueSession(this.adminUser())) };
    }

    const found = await this.prisma.staff.findUnique({ where: { email } });
    const staff = found && !found.removedAt && found.id !== ADMIN_ID ? found : null;
    const passwordOk = await verifyPassword(dto.password, staff?.passwordHash ?? (await this.dummyHash));
    if (!staff || !passwordOk) throw this.invalidCredentials();

    if (!staff.verified) {
      await this.sendOtp(staff);
      return { otpRequired: true, challenge: await this.signChallenge(staff.id), email: staff.email };
    }

    return { otpRequired: false, ...(await this.issueSession(toUser(staff))) };
  }

  /** Checks the emailed code; on success marks the staff member verified and signs them in. */
  async verifyOtp(challenge: string, code: string) {
    const staff = await this.staffFromChallenge(challenge);
    if (staff.verified) throw new BadRequestException('Account already verified. Sign in again.');

    if (!staff.otpHash || !staff.otpExpiresAt || staff.otpExpiresAt < new Date()) {
      throw new BadRequestException('Code expired. Request a new one.');
    }
    if (staff.otpAttempts >= OTP_MAX_ATTEMPTS) {
      throw new BadRequestException('Too many wrong attempts. Request a new code.');
    }

    if (!safeEqual(hashOtp(code), staff.otpHash)) {
      await this.prisma.staff.update({
        where: { id: staff.id },
        data: { otpAttempts: { increment: 1 } },
      });
      throw new BadRequestException('Incorrect code');
    }

    const verified = await this.prisma.staff.update({
      where: { id: staff.id },
      data: { verified: true, otpHash: null, otpExpiresAt: null, otpAttempts: 0, otpResentAt: null },
    });
    return this.issueSession(toUser(verified));
  }

  async resendOtp(challenge: string) {
    const staff = await this.staffFromChallenge(challenge);
    if (staff.verified) throw new BadRequestException('Account already verified. Sign in again.');
    assertResendAllowed(staff.otpResentAt);
    await this.sendOtp(staff);
    await this.prisma.staff.update({ where: { id: staff.id }, data: { otpResentAt: new Date() } });
  }

  /** Validates the refresh token and issues a new access token. */
  async refresh(refreshToken: string): Promise<string> {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: requireJwtSecret('JWT_REFRESH_SECRET'),
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.findUser(payload);
    if (!user) throw new UnauthorizedException('Invalid or expired refresh token');

    return this.sign(toPayload(user), 'JWT_ACCESS_SECRET', 'JWT_ACCESS_EXPIRES_IN', '15m');
  }

  /** Resolves a token payload to the current user, or null if the account no longer matches. */
  async findUser(payload: JwtPayload): Promise<AdminUser | null> {
    if (payload.sub === ADMIN_ID) {
      return payload.email === this.adminEmail() ? this.adminUser() : null;
    }
    const staff = await this.prisma.staff.findUnique({ where: { id: payload.sub } });
    return staff?.verified && !staff.removedAt ? toUser(staff) : null;
  }

  private async issueSession(user: AdminUser) {
    const payload = toPayload(user);
    const [accessToken, refreshToken] = await Promise.all([
      this.sign(payload, 'JWT_ACCESS_SECRET', 'JWT_ACCESS_EXPIRES_IN', '15m'),
      this.sign(payload, 'JWT_REFRESH_SECRET', 'JWT_REFRESH_EXPIRES_IN', '7d'),
    ]);
    return { user, tokens: { accessToken, refreshToken } };
  }

  private async sendOtp(staff: Staff) {
    const otp = generateOtp();
    await this.prisma.staff.update({
      where: { id: staff.id },
      data: { otpHash: hashOtp(otp), otpExpiresAt: new Date(Date.now() + OTP_TTL_MS), otpAttempts: 0 },
    });
    await this.mail.send(staff.email, otpEmail({ name: staff.name, otp, minutes: OTP_TTL_MS / 60_000 }));
  }

  // The challenge proves the password step passed. It uses its own secret so it can never act as an access token.
  private signChallenge(staffId: string) {
    const payload: OtpChallengePayload = { sub: staffId, typ: 'otp' };
    return this.jwtService.signAsync(payload, {
      secret: this.challengeSecret(),
      expiresIn: '15m',
      algorithm: 'HS256',
    });
  }

  private async staffFromChallenge(challenge: string): Promise<Staff> {
    let payload: OtpChallengePayload;
    try {
      payload = this.jwtService.verify<OtpChallengePayload>(challenge, {
        secret: this.challengeSecret(),
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Verification session expired. Sign in again.');
    }
    const staff = payload.typ === 'otp' ? await this.prisma.staff.findUnique({ where: { id: payload.sub } }) : null;
    if (!staff || staff.removedAt) throw new UnauthorizedException('Verification session expired. Sign in again.');
    return staff;
  }

  private challengeSecret() {
    return `${requireJwtSecret('JWT_ACCESS_SECRET')}:otp-challenge`;
  }

  private invalidCredentials() {
    return new UnauthorizedException('Invalid email or password');
  }

  private adminEmail() {
    return requireEnv('ADMIN_EMAIL').toLowerCase();
  }

  private adminUser(): AdminUser {
    return {
      id: ADMIN_ID,
      email: this.adminEmail(),
      name: this.configService.get<string>('ADMIN_NAME')?.trim() || 'Admin',
      role: 'ADMIN',
      staffRole: 'admin',
    };
  }

  private sign(
    payload: JwtPayload,
    secretKey: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET',
    expiresKey: string,
    fallback: string,
  ) {
    return this.jwtService.signAsync(payload, {
      secret: requireJwtSecret(secretKey),
      expiresIn: (this.configService.get<string>(expiresKey)?.trim() ||
        fallback) as `${number}${'s' | 'm' | 'h' | 'd'}`,
      algorithm: 'HS256',
    });
  }
}

function toUser(staff: Staff): AdminUser {
  return { id: staff.id, email: staff.email, name: staff.name, role: 'EMPLOYEE', staffRole: staff.role };
}

function toPayload(user: AdminUser): JwtPayload {
  return { sub: user.id, email: user.email, role: user.role };
}
