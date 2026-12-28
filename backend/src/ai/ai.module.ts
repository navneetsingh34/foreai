import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module';
import { AssistantModule } from '../assistant/assistant.module';
import { PublicModule } from '../public/public.module';
import { AiAskService } from './ai-ask.service';
import { AiChatService } from './ai-chat.service';
import { AiLimitsService } from './ai-limits.service';
import { AiSearchService } from './ai-search.service';
import { AiController } from './ai.controller';
import { DeepseekService } from './deepseek.service';

@Module({
  imports: [AccountModule, AssistantModule, PublicModule],
  controllers: [AiController],
  providers: [DeepseekService, AiLimitsService, AiSearchService, AiAskService, AiChatService],
})
export class AiModule {}
