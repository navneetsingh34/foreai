import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { randomUUID } from 'crypto';
import { Request, Response } from 'express';
import { authCookieOptions, clearAuthCookieOptions } from '../common/cookie-options';
import { Public } from '../common/decorators/public.decorator';
import { RESEND_COOLDOWN_SECONDS } from '../common/utils/resend-cooldown';
import {
  ACCOUNT_ACCESS_COOKIE,
  ACCOUNT_REFRESH_COOKIE,
  AccountAuthGuard,
  CurrentAccount,
} from './account-auth.guard';
import { Account, AccountService } from './account.service';
import {
  AccountLoginDto,
  ChallengeDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  SignupDto,
  VerifyCodeDto,
} from './dto/account.dto';
import { GoogleService } from './google.service';

const ACCESS_MAX_AGE = 15 * 60 * 1000;
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const GOOGLE_STATE_COOKIE = 'googleOAuthState';

type Session = { account: Account; tokens: { accessToken: string; refreshToken: string } };

/** Public-site customer accounts. @Public() skips the staff JWT guard; customer routes use AccountAuthGuard. */
@Public()
@Controller('account')
export class AccountController {
  private readonly logger = new Logger(AccountController.name);

  constructor(
    private readonly accounts: AccountService,
    private readonly google: GoogleService,
  ) {}

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('signup')
  signup(@Body() dto: SignupDto) {
    return this.accounts.signup(dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: AccountLoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.accounts.login(dto.email, dto.password);
    if (result.verificationRequired) {
      return { verificationRequired: true, challenge: result.challenge, email: result.email };
    }
    return this.startSession(res, result);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: VerifyCodeDto, @Res({ passthrough: true }) res: Response) {
    return this.startSession(res, await this.accounts.verifyEmail(dto.challenge, dto.code));
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('resend-code')
  @HttpCode(HttpStatus.OK)
  async resendCode(@Body() dto: ChallengeDto) {
    await this.accounts.resendCode(dto.challenge);
    return { message: 'A new code is on its way', retryAfter: RESEND_COOLDOWN_SECONDS };
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.accounts.forgotPassword(dto.email);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto, @Res({ passthrough: true }) res: Response) {
    return this.startSession(res, await this.accounts.resetPassword(dto.challenge, dto.code, dto.password));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[ACCOUNT_REFRESH_COOKIE];
    if (!token) throw new UnauthorizedException('Not signed in');
    try {
      res.cookie(ACCOUNT_ACCESS_COOKIE, await this.accounts.refresh(token), authCookieOptions(ACCESS_MAX_AGE));
      return { message: 'Session refreshed' };
    } catch (err) {
      this.clearSession(res);
      throw err;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    this.clearSession(res);
    return { message: 'Signed out' };
  }

  @UseGuards(AccountAuthGuard)
  @Get('me')
  me(@CurrentAccount() account: Account) {
    return { account };
  }

  /** Which sign-in options the site should show. */
  @Get('providers')
  providers() {
    return { google: this.google.enabled };
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get('google')
  googleStart(@Query('next') next: string | undefined, @Res() res: Response) {
    if (!this.google.enabled) return res.redirect(`${this.google.siteUrl}/login?error=google_unavailable`);
    const state = randomUUID();
    res.cookie(GOOGLE_STATE_COOKIE, `${state}|${safeNext(next)}`, authCookieOptions(10 * 60 * 1000));
    return res.redirect(this.google.authUrl(state));
  }

  @Get('google/callback')
  async googleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const [expectedState, next = '/'] = String(req.cookies?.[GOOGLE_STATE_COOKIE] ?? '').split('|');
    res.clearCookie(GOOGLE_STATE_COOKIE, clearAuthCookieOptions());
    const fail = () => res.redirect(`${this.google.siteUrl}/login?error=google`);

    // No code means the user cancelled on Google's screen; a state mismatch means a forged or stale callback.
    if (!code || !state || !expectedState || state !== expectedState) return fail();
    try {
      const session = await this.accounts.googleLogin(await this.google.profileFromCode(code));
      this.setSession(res, session);
      return res.redirect(`${this.google.siteUrl}${safeNext(next)}`);
    } catch (err) {
      this.logger.warn(`Google sign-in failed: ${err instanceof Error ? err.message : String(err)}`);
      if (err instanceof ForbiddenException) return res.redirect(`${this.google.siteUrl}/login?error=suspended`);
      return fail();
    }
  }

  private startSession(res: Response, session: Session) {
    this.setSession(res, session);
    return { account: session.account };
  }

  private setSession(res: Response, { tokens }: Session) {
    res.cookie(ACCOUNT_ACCESS_COOKIE, tokens.accessToken, authCookieOptions(ACCESS_MAX_AGE));
    res.cookie(ACCOUNT_REFRESH_COOKIE, tokens.refreshToken, authCookieOptions(REFRESH_MAX_AGE));
  }

  private clearSession(res: Response) {
    res.clearCookie(ACCOUNT_ACCESS_COOKIE, clearAuthCookieOptions());
    res.clearCookie(ACCOUNT_REFRESH_COOKIE, clearAuthCookieOptions());
  }
}

/** Only same-site paths, so the post-login redirect can't be pointed at another domain. */
function safeNext(next: string | undefined) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.includes('|') ? next : '/';
}
