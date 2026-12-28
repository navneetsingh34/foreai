import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Request } from 'express';
import { AccountAuthGuard, CurrentAccount } from '../account/account-auth.guard';
import { Account } from '../account/account.service';
import { Public } from '../common/decorators/public.decorator';
import { BillingService } from './billing.service';

class CheckoutDto {
  @IsString() @IsNotEmpty() @MaxLength(64) planId!: string;
}

class ConfirmDto {
  @IsString() @IsNotEmpty() @MaxLength(255) sessionId!: string;
}

/** Customer billing on the public site. @Public() skips the staff guard; customer routes use AccountAuthGuard. */
@Public()
@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get('status')
  status() {
    return { enabled: this.billing.enabled };
  }

  @UseGuards(AccountAuthGuard)
  @Get('subscription')
  async subscription(@CurrentAccount() account: Account) {
    return { subscription: await this.billing.current(account.id) };
  }

  @UseGuards(AccountAuthGuard)
  @Post('checkout')
  @HttpCode(HttpStatus.OK)
  checkout(@CurrentAccount() account: Account, @Body() dto: CheckoutDto) {
    return this.billing.checkout(account, dto.planId);
  }

  @UseGuards(AccountAuthGuard)
  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  confirm(@CurrentAccount() account: Account, @Body() dto: ConfirmDto) {
    return this.billing.confirm(account, dto.sessionId);
  }

  @UseGuards(AccountAuthGuard)
  @Post('portal')
  @HttpCode(HttpStatus.OK)
  portal(@CurrentAccount() account: Account) {
    return this.billing.portal(account);
  }

  /** Called by Stripe, not a browser: no cookies or CSRF token, authenticated by the signature instead. */
  @SkipThrottle()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  webhook(@Req() req: Request & { rawBody?: Buffer }, @Headers('stripe-signature') signature?: string) {
    return this.billing.handleWebhook(req.rawBody, signature);
  }
}
