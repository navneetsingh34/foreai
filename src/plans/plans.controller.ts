import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CreatePlanDto, UpdatePlanDto } from './dto/plan.dto';
import { PlansService } from './plans.service';

/** Plan management is admin-only. */
@Roles('ADMIN')
@Controller('plans')
export class PlansController {
  constructor(private readonly plans: PlansService) {}

  @Get()
  async list() {
    return { plans: await this.plans.list() };
  }

  @Post()
  create(@Body() dto: CreatePlanDto, @GetUser() user: { id: string }) {
    return this.plans.create(dto, user);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePlanDto, @GetUser() user: { id: string }) {
    return this.plans.update(id, dto, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @GetUser() user: { id: string }) {
    return this.plans.remove(id, user);
  }
}
