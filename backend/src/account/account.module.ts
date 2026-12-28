import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AccountAuthGuard } from './account-auth.guard';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';
import { GoogleService } from './google.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [AccountController],
  providers: [AccountService, GoogleService, AccountAuthGuard],
  exports: [AccountService, AccountAuthGuard],
})
export class AccountModule {}
