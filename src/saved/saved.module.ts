import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module';
import { SavedController } from './saved.controller';
import { SavedAlertsService } from './saved-alerts.service';
import { SavedService } from './saved.service';

@Module({
  imports: [AccountModule],
  controllers: [SavedController],
  providers: [SavedService, SavedAlertsService],
})
export class SavedModule {}
