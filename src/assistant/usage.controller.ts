import { Body, Controller, Get, Put } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AssistantService } from './assistant.service';

/** Blank or null = no limit. */
const blankToNull = ({ value }: { value: unknown }) => (value === '' || value === null ? null : value);

class FreeAllowanceDto {
  @IsOptional() @Transform(blankToNull) @IsInt() @Min(0) @Max(10_000_000) messages?: number | null;
  @IsOptional() @Transform(blankToNull) @IsInt() @Min(0) @Max(2_000_000_000) tokens?: number | null;
}

/** AI usage reporting and the free allowance: admin-only. */
@Roles('ADMIN')
@Controller('usage')
export class UsageController {
  constructor(private readonly assistant: AssistantService) {}

  @Get('overview')
  overview() {
    return this.assistant.overview();
  }

  @Put('free')
  async setFree(@Body() dto: FreeAllowanceDto, @GetUser() user: { id: string }) {
    return { free: await this.assistant.setFreeAllowance({ messages: dto.messages ?? null, tokens: dto.tokens ?? null }, user.id) };
  }
}
