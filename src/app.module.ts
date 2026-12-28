import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';

import { AppController } from './app.controller';
import { AccountModule } from './account/account.module';
import { AuthModule } from './auth/auth.module';
import { MailModule } from './mail/mail.module';
import { PrismaModule } from './prisma/prisma.module';
import { StaffModule } from './staff/staff.module';
import { PlansModule } from './plans/plans.module';
import { UsersModule } from './users/users.module';
import { BillingModule } from './billing/billing.module';
import { AiModule } from './ai/ai.module';
import { AssistantModule } from './assistant/assistant.module';
import { ListingsModule } from './listings/listings.module';
import { MediaModule } from './media/media.module';
import { PublicModule } from './public/public.module';
import { SavedModule } from './saved/saved.module';
import { SyncModule } from './sync/sync.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RoleGuard } from './common/guards/role.guard';
import { CsrfInterceptor } from './common/interceptors/csrf.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ name: 'default', limit: 300, ttl: 60_000 }]),
    PrismaModule,
    MailModule,
    AuthModule,
    StaffModule,
    PlansModule,
    UsersModule,
    BillingModule,
    AssistantModule,
    AiModule,
    AccountModule,
    ListingsModule,
    MediaModule,
    PublicModule,
    SavedModule,
    SyncModule,
  ],
  controllers: [AppController],
  providers: [
    // Order matters: authenticate first, then rate-limit, then check roles.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: RoleGuard },
    { provide: APP_INTERCEPTOR, useClass: CsrfInterceptor },
  ],
})
export class AppModule {}
