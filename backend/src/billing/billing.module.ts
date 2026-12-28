import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';

@Module({
  imports: [AccountModule],
  controllers: [BillingController],
  providers: [BillingService],
})
export class BillingModule {}
