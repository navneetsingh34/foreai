import { Controller, Get, UseGuards } from '@nestjs/common';
import { AccountAuthGuard, CurrentAccount } from '../account/account-auth.guard';
import { Account } from '../account/account.service';
import { Public } from '../common/decorators/public.decorator';
import { AssistantService } from './assistant.service';

/** AI assistant for signed-in customers. @Public() skips the staff guard; AccountAuthGuard checks the customer. */
@Public()
@UseGuards(AccountAuthGuard)
@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Get('usage')
  async usage(@CurrentAccount() account: Account) {
    return { usage: await this.assistant.usage(account.id) };
  }
}
