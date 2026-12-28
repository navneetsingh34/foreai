import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { Account, AccountService } from './account.service';

export const ACCOUNT_ACCESS_COOKIE = 'userAccessToken';
export const ACCOUNT_REFRESH_COOKIE = 'userRefreshToken';

type AccountRequest = Request & { account?: Account };

/** Requires a signed-in public-site customer (routes using it must also be @Public() to skip the staff guard). */
@Injectable()
export class AccountAuthGuard implements CanActivate {
  constructor(private readonly accounts: AccountService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AccountRequest>();
    const token = req.cookies?.[ACCOUNT_ACCESS_COOKIE];
    const account = typeof token === 'string' ? await this.accounts.accountFromAccessToken(token) : null;
    if (!account) throw new UnauthorizedException('Not signed in');
    req.account = account;
    return true;
  }
}

export const CurrentAccount = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AccountRequest>().account,
);
