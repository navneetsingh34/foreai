import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import { requireJwtSecret } from '../common/env';
import { generateOtp, hashOtp, hashPassword, safeEqual, verifyPassword } from '../common/utils/password';
import { assertResendAllowed } from '../common/utils/resend-cooldown';
import { customerCodeEmail } from '../mail/templates';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { SignupDto } from './dto/account.dto';

export interface Account {
  id: string;
  name: string;
  email: string;
  hasPassword: boolean;
  emailAlerts: boolean;
}

type CodePurpose = 'verify' | 'reset';

interface SessionPayload {
  sub: string;
  typ: 'user';
}

/** Proves the previous step passed; keyed by email so "forgot password" never reveals whether an account exists. */
interface ChallengePayload {
  sub: string;
  typ: 'user-challenge';
  purpose: CodePurpose;
}

export interface GoogleProfile {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
}

export const SUSPENDED_MESSAGE = 'Your account is suspended. Please contact support.';

const CODE_TTL_MS = 10 * 60 * 1000;
const CODE_MAX_ATTEMPTS = 5;
const ACCESS_TTL = '15m';
const REFRESH_TTL = '30d';

/**
 * Public-site customer accounts. Kept apart from staff auth: tokens are signed with keys derived
 * from (but different to) the admin secrets, and live in different cookies, so a customer session
 * can never be accepted by the admin API and vice versa.
 */
@Injectable()
export class AccountService {
  private readonly dummyHash = hashPassword('dummy-password-for-timing');

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
  ) {}

  async signup(dto: SignupDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing?.verified) {
      throw new ConflictException('An account with this email already exists. Sign in instead.');
    }

    const passwordHash = await hashPassword(dto.password);
    // An unverified leftover can be taken over: nobody can use it until the inbox owner enters the code.
    const user = existing
      ? await this.prisma.user.update({ where: { id: existing.id }, data: { name: dto.name, passwordHash } })
      : await this.prisma.user.create({ data: { name: dto.name, email: dto.email, passwordHash } });

    await this.sendCode(user, 'verify');
    return { challenge: await this.signChallenge(user.email, 'verify'), email: user.email };
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const ok = await verifyPassword(password, user?.passwordHash ?? (await this.dummyHash));
    if (!user || !user.passwordHash || !ok) {
      throw new UnauthorizedException('Invalid email or password');
    }
    // Only someone who knows the password learns the account is suspended.
    if (user.suspendedAt) throw new ForbiddenException(SUSPENDED_MESSAGE);

    if (!user.verified) {
      await this.sendCode(user, 'verify');
      return {
        verificationRequired: true as const,
        challenge: await this.signChallenge(user.email, 'verify'),
        email: user.email,
      };
    }
    return { verificationRequired: false as const, ...(await this.issueSession(user)) };
  }

  async verifyEmail(challenge: string, code: string) {
    const email = await this.readChallenge(challenge, 'verify');
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new BadRequestException('Incorrect code');
    if (user.verified) throw new BadRequestException('Email already confirmed. Sign in instead.');

    await this.checkCode(user, 'verify', code);
    const verified = await this.prisma.user.update({ where: { id: user.id }, data: { verified: true, ...clearCode } });
    return this.issueSession(verified);
  }

  async resendCode(challenge: string) {
    const payload = await this.verifyChallengeToken(challenge);
    const user = await this.prisma.user.findUnique({ where: { email: payload.sub } });
    if (payload.purpose === 'verify' && user?.verified) {
      throw new BadRequestException('Email already confirmed. Sign in instead.');
    }
    if (!user) return; // reset for an unknown email: stay silent
    assertResendAllowed(user.otpResentAt);
    await this.sendCode(user, payload.purpose);
    await this.prisma.user.update({ where: { id: user.id }, data: { otpResentAt: new Date() } });
  }

  /** Always succeeds and always returns a challenge, so the response doesn't reveal whether the email exists. */
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user) await this.sendCode(user, 'reset');
    return { challenge: await this.signChallenge(email, 'reset') };
  }

  async resetPassword(challenge: string, code: string, password: string) {
    const email = await this.readChallenge(challenge, 'reset');
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new BadRequestException('Incorrect code');

    await this.checkCode(user, 'reset', code);
    // The code reached their inbox, so this also confirms the email.
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(password), verified: true, ...clearCode },
    });
    return this.issueSession(updated);
  }

  /** Signs in (or signs up) with a Google profile. A verified Google email links to an existing account. */
  async googleLogin(profile: GoogleProfile) {
    if (!profile.email_verified) throw new UnauthorizedException('Google email is not verified');
    const email = profile.email.toLowerCase();

    let user = await this.prisma.user.findUnique({ where: { googleId: profile.sub } });
    if (!user) {
      const byEmail = await this.prisma.user.findUnique({ where: { email } });
      user = byEmail
        ? await this.prisma.user.update({
            where: { id: byEmail.id },
            data: { googleId: profile.sub, verified: true, ...clearCode },
          })
        : await this.prisma.user.create({
            data: { name: profile.name?.trim() || email.split('@')[0], email, googleId: profile.sub, verified: true },
          });
    }
    return this.issueSession(user);
  }

  async refresh(refreshToken: string) {
    let payload: SessionPayload;
    try {
      payload = await this.jwt.verifyAsync<SessionPayload>(refreshToken, {
        secret: this.secret('refresh'),
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Session expired. Sign in again.');
    }
    const user = payload.typ === 'user' ? await this.findVerified(payload.sub) : null;
    if (!user) throw new UnauthorizedException('Session expired. Sign in again.');
    return this.sign(user.id, 'access');
  }

  /** Resolves an access-token cookie to the signed-in customer, or null. */
  async accountFromAccessToken(token: string): Promise<Account | null> {
    try {
      const payload = await this.jwt.verifyAsync<SessionPayload>(token, {
        secret: this.secret('access'),
        algorithms: ['HS256'],
      });
      if (payload.typ !== 'user') return null;
      const user = await this.findVerified(payload.sub);
      return user ? toAccount(user) : null;
    } catch {
      return null;
    }
  }

  private async findVerified(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    // Suspending or removing an account ends its live sessions: every request and refresh lands here.
    return user?.verified && !user.suspendedAt && !user.deletedAt ? user : null;
  }

  private async issueSession(user: User) {
    // Covers every way in: password, email code, password reset and Google.
    if (user.suspendedAt) throw new ForbiddenException(SUSPENDED_MESSAGE);
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const [accessToken, refreshToken] = await Promise.all([this.sign(user.id, 'access'), this.sign(user.id, 'refresh')]);
    return { account: toAccount(user), tokens: { accessToken, refreshToken } };
  }

  private sign(userId: string, kind: 'access' | 'refresh') {
    const payload: SessionPayload = { sub: userId, typ: 'user' };
    return this.jwt.signAsync(payload, {
      secret: this.secret(kind),
      expiresIn: kind === 'access' ? ACCESS_TTL : REFRESH_TTL,
      algorithm: 'HS256',
    });
  }

  private async sendCode(user: User, purpose: CodePurpose) {
    const otp = generateOtp();
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        otpHash: hashOtp(otp),
        otpPurpose: purpose,
        otpExpiresAt: new Date(Date.now() + CODE_TTL_MS),
        otpAttempts: 0,
      },
    });
    await this.mail.send(user.email, customerCodeEmail({ name: user.name, otp, minutes: CODE_TTL_MS / 60_000, purpose }));
  }

  private async checkCode(user: User, purpose: CodePurpose, code: string) {
    if (user.otpPurpose !== purpose || !user.otpHash || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
      throw new BadRequestException('Code expired. Request a new one.');
    }
    if (user.otpAttempts >= CODE_MAX_ATTEMPTS) {
      throw new BadRequestException('Too many wrong attempts. Request a new code.');
    }
    if (!safeEqual(hashOtp(code), user.otpHash)) {
      await this.prisma.user.update({ where: { id: user.id }, data: { otpAttempts: { increment: 1 } } });
      throw new BadRequestException('Incorrect code');
    }
  }

  private signChallenge(email: string, purpose: CodePurpose) {
    const payload: ChallengePayload = { sub: email, typ: 'user-challenge', purpose };
    return this.jwt.signAsync(payload, { secret: this.secret('challenge'), expiresIn: '30m', algorithm: 'HS256' });
  }

  private async verifyChallengeToken(challenge: string): Promise<ChallengePayload> {
    try {
      const payload = await this.jwt.verifyAsync<ChallengePayload>(challenge, {
        secret: this.secret('challenge'),
        algorithms: ['HS256'],
      });
      if (payload.typ === 'user-challenge') return payload;
    } catch {
      // fall through
    }
    throw new UnauthorizedException('This step expired. Please start again.');
  }

  private async readChallenge(challenge: string, purpose: CodePurpose) {
    const payload = await this.verifyChallengeToken(challenge);
    if (payload.purpose !== purpose) throw new UnauthorizedException('This step expired. Please start again.');
    return payload.sub;
  }

  // Derived keys keep customer tokens unusable on admin routes (and admin tokens here).
  private secret(kind: 'access' | 'refresh' | 'challenge') {
    const base = requireJwtSecret(kind === 'refresh' ? 'JWT_REFRESH_SECRET' : 'JWT_ACCESS_SECRET');
    return `${base}:customer-${kind}`;
  }
}

const clearCode = { otpHash: null, otpPurpose: null, otpExpiresAt: null, otpAttempts: 0, otpResentAt: null };

function toAccount(user: User): Account {
  return { id: user.id, name: user.name, email: user.email, hasPassword: Boolean(user.passwordHash), emailAlerts: user.emailAlerts };
}
