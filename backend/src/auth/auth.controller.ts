import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { randomUUID } from 'crypto';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RESEND_COOLDOWN_SECONDS } from '../common/utils/resend-cooldown';
import { LoginDto } from './dto/login.dto';
import { OtpChallengeDto, VerifyOtpDto } from './dto/verify-otp.dto';
import { Public } from '../common/decorators/public.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { RequestUser } from '../common/types/request-user.interface';
import { authCookieOptions, clearAuthCookieOptions } from '../common/cookie-options';

const ACCESS_COOKIE_MAX_AGE = 15 * 60 * 1000;
const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** Issues the CSRF token (double-submit cookie) required for state-changing requests. */
  @Public()
  @Get('csrf-token')
  getCsrfToken(@Res({ passthrough: true }) res: Response) {
    const token = randomUUID();
    res.cookie('csrfToken', token, authCookieOptions(24 * 60 * 60 * 1000, false));
    return { csrfToken: token };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto);
    if (result.otpRequired) {
      // First sign-in for this staff member: no session until the emailed code is confirmed.
      return { otpRequired: true, challenge: result.challenge, email: result.email };
    }
    this.setSessionCookies(res, result.tokens);
    return { user: result.user };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() dto: VerifyOtpDto, @Res({ passthrough: true }) res: Response) {
    const { user, tokens } = await this.authService.verifyOtp(dto.challenge, dto.code);
    this.setSessionCookies(res, tokens);
    return { user };
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  async resendOtp(@Body() dto: OtpChallengeDto) {
    await this.authService.resendOtp(dto.challenge);
    return { message: 'A new code has been sent', retryAfter: RESEND_COOLDOWN_SECONDS };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.['refreshToken'];
    if (!refreshToken) throw new UnauthorizedException('Refresh token missing');

    try {
      const accessToken = await this.authService.refresh(refreshToken);
      res.cookie('accessToken', accessToken, authCookieOptions(ACCESS_COOKIE_MAX_AGE));
      return { message: 'Token refreshed' };
    } catch (err) {
      this.clearCookies(res);
      throw err;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    this.clearCookies(res);
    return { message: 'Logged out' };
  }

  @Get('me')
  me(@GetUser() user: RequestUser) {
    return { user };
  }

  private setSessionCookies(res: Response, tokens: { accessToken: string; refreshToken: string }) {
    res.cookie('accessToken', tokens.accessToken, authCookieOptions(ACCESS_COOKIE_MAX_AGE));
    res.cookie('refreshToken', tokens.refreshToken, authCookieOptions(REFRESH_COOKIE_MAX_AGE));
  }

  private clearCookies(res: Response) {
    res.clearCookie('accessToken', clearAuthCookieOptions());
    res.clearCookie('refreshToken', clearAuthCookieOptions());
    res.clearCookie('csrfToken', clearAuthCookieOptions(false));
  }
}
