import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module';
import { PublicModule } from '../public/public.module';
import { AskService } from './ask.service';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { AssistantController } from './assistant.controller';
import { UsageController } from './usage.controller';
import { AssistantService } from './assistant.service';

@Module({
  imports: [AccountModule, PublicModule],
  controllers: [AssistantController, ChatController, UsageController],
  providers: [AssistantService, AskService, ChatService],
  exports: [AssistantService, AskService, ChatService],
})
export class AssistantModule {}
