import { Controller, Delete, Get, Param, UseGuards } from '@nestjs/common';
import { AccountAuthGuard, CurrentAccount } from '../account/account-auth.guard';
import { Account } from '../account/account.service';
import { Public } from '../common/decorators/public.decorator';
import { ChatService } from './chat.service';

/** The signed-in customer's assistant conversations. Messages are sent through POST /chat (see ../ai). */
@Public()
@Controller('assistant')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @UseGuards(AccountAuthGuard)
  @Get('conversations')
  list(@CurrentAccount() account: Account) {
    return this.chat.list(account.id);
  }

  @UseGuards(AccountAuthGuard)
  @Get('conversations/:id')
  get(@CurrentAccount() account: Account, @Param('id') id: string) {
    return this.chat.get(account.id, id);
  }

  @UseGuards(AccountAuthGuard)
  @Delete('conversations/:id')
  remove(@CurrentAccount() account: Account, @Param('id') id: string) {
    return this.chat.remove(account.id, id);
  }
}
