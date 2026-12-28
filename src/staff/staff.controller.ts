import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../common/decorators/roles.decorator';
import { CreateStaffDto, SetRoleDto } from './dto/create-staff.dto';
import { StaffService } from './staff.service';

/** Staff management is admin-only; staff can use the rest of the panel. */
@Roles('ADMIN')
@Controller('staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Get()
  async list() {
    return { staff: await this.staffService.list() };
  }

  @Post()
  create(@Body() dto: CreateStaffDto) {
    return this.staffService.create(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post(':id/resend-invite')
  @HttpCode(HttpStatus.OK)
  resendInvite(@Param('id') id: string) {
    return this.staffService.resendInvite(id);
  }

  @Patch(':id/role')
  setRole(@Param('id') id: string, @Body() dto: SetRoleDto) {
    return this.staffService.setRole(id, dto.role);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.staffService.remove(id);
  }
}
