import { Module } from '@nestjs/common';
import { AssistantModule } from '../assistant/assistant.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [AssistantModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
