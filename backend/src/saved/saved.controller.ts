import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsString, MaxLength, MinLength } from 'class-validator';
import { AccountAuthGuard, CurrentAccount } from '../account/account-auth.guard';
import { Account } from '../account/account.service';
import { Public } from '../common/decorators/public.decorator';
import { SavedService } from './saved.service';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);

class CollectionDto {
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(60) name!: string;
}

class ProfileDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(80) name!: string;
}

class AlertsDto {
  @IsBoolean() enabled!: boolean;
}

class SaveListingDto {
  @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) collectionIds!: string[];
}

/** Customer-only: @Public() skips the staff guard, AccountAuthGuard requires a signed-in customer. */
@Public()
@UseGuards(AccountAuthGuard)
@Controller('saved')
export class SavedController {
  constructor(private readonly saved: SavedService) {}

  @Patch('profile')
  async profile(@CurrentAccount() a: Account, @Body() dto: ProfileDto) {
    await this.saved.updateName(a.id, dto.name);
    return { account: { ...a, name: dto.name } };
  }

  @Patch('alerts')
  async alerts(@CurrentAccount() a: Account, @Body() dto: AlertsDto) {
    await this.saved.updateAlerts(a.id, dto.enabled);
    return { account: { ...a, emailAlerts: dto.enabled } };
  }

  @Get()
  overview(@CurrentAccount() a: Account) {
    return this.saved.overview(a.id);
  }

  @Get('collections/:id')
  items(@CurrentAccount() a: Account, @Param('id') id: string) {
    return this.saved.items(a.id, id);
  }

  @Post('collections')
  create(@CurrentAccount() a: Account, @Body() dto: CollectionDto) {
    return this.saved.create(a.id, dto.name);
  }

  @Patch('collections/:id')
  async rename(@CurrentAccount() a: Account, @Param('id') id: string, @Body() dto: CollectionDto) {
    await this.saved.rename(a.id, id, dto.name);
    return { message: 'Renamed' };
  }

  @Delete('collections/:id')
  async remove(@CurrentAccount() a: Account, @Param('id') id: string) {
    await this.saved.remove(a.id, id);
    return { message: 'Deleted' };
  }

  @Put('listings/:listingId')
  save(@CurrentAccount() a: Account, @Param('listingId', ParseUUIDPipe) listingId: string, @Body() dto: SaveListingDto) {
    return this.saved.setListing(a.id, listingId, dto.collectionIds);
  }

  @Delete()
  async removeAll(@CurrentAccount() a: Account) {
    await this.saved.removeAll(a.id);
    return { message: 'Deleted' };
  }

  @Delete('collections/:id/listings')
  async clear(@CurrentAccount() a: Account, @Param('id') id: string) {
    await this.saved.clear(a.id, id);
    return { message: 'Removed' };
  }

  @Delete('collections/:id/listings/:listingId')
  async removeListing(@CurrentAccount() a: Account, @Param('id') id: string, @Param('listingId', ParseUUIDPipe) listingId: string) {
    await this.saved.removeFrom(a.id, id, listingId);
    return { message: 'Removed' };
  }
}
