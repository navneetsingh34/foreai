import { Body, Controller, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { Request } from 'express';
import { AccountAuthGuard, CurrentAccount } from '../account/account-auth.guard';
import { Account } from '../account/account.service';
import { Public } from '../common/decorators/public.decorator';
import { AiAskService } from './ai-ask.service';
import { AiChatService } from './ai-chat.service';
import { AiSearchService } from './ai-search.service';

class SearchDto {
  @IsString() @Length(1, 500, { message: 'text must be 1 to 500 characters' }) text!: string;
}

class AskDto {
  @IsUUID() listingId!: string;
  @IsString() @Length(1, 500, { message: 'question must be 1 to 500 characters' }) question!: string;
}

class ChatDto {
  @IsString() @Length(1, 500, { message: 'message must be 1 to 500 characters' }) message!: string;
  @IsOptional() @IsString() @MaxLength(40) conversationId?: string;
}

/** 10 requests a minute per visitor, on top of the daily caps in AiLimitsService and each customer's plan. */
const PER_MINUTE = { default: { limit: 10, ttl: 60_000 } };

/**
 * The AI features. Search, property questions and chat all need a signed-in customer and are counted against
 * their plan (visitors without an account get the website's basic word search instead). @Public() skips the staff guard; AccountAuthGuard checks the customer.
 */
@Public()
@Controller()
export class AiController {
  constructor(
    private readonly search: AiSearchService,
    private readonly ask: AiAskService,
    private readonly chat: AiChatService,
  ) {}

  @Throttle(PER_MINUTE)
  @UseGuards(AccountAuthGuard)
  @Post('ai-search')
  @HttpCode(HttpStatus.OK)
  aiSearch(@CurrentAccount() account: Account, @Body() dto: SearchDto) {
    return this.search.search(dto.text, account.id);
  }

  @Throttle(PER_MINUTE)
  @UseGuards(AccountAuthGuard)
  @Post('ask')
  @HttpCode(HttpStatus.OK)
  askAboutProperty(@CurrentAccount() account: Account, @Body() dto: AskDto) {
    return this.ask.ask(account.id, dto.listingId, dto.question);
  }

  @Throttle(PER_MINUTE)
  @UseGuards(AccountAuthGuard)
  @Post('chat')
  @HttpCode(HttpStatus.OK)
  assistantChat(@CurrentAccount() account: Account, @Body() dto: ChatDto) {
    return this.chat.chat(account.id, dto.message, dto.conversationId);
  }
}
