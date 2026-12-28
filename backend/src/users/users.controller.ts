import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { GetUser } from '../common/decorators/get-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { SuspendUserDto, UpdateUserDto } from './dto/users.dto';
import { USER_SORTS, USER_STATUSES, UserQuery, UsersService } from './users.service';

const posInt = (v: string | undefined) => (v && /^\d+$/.test(v) ? Number(v) : undefined);

/** Managing public-site customers is admin-only. */
@Roles('ADMIN')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() q: Record<string, string | undefined>) {
    const query: UserQuery = {
      q: q.q?.slice(0, 100),
      status: USER_STATUSES.includes(q.status as never) ? (q.status as UserQuery['status']) : undefined,
      sort: USER_SORTS.includes(q.sort as never) ? (q.sort as UserQuery['sort']) : 'newest',
      page: Math.max(1, posInt(q.page) ?? 1),
      pageSize: Math.min(100, Math.max(1, posInt(q.pageSize) ?? 25)),
    };
    return this.users.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.users.get(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateUserDto, @GetUser() actor: { id: string }) {
    return this.users.update(id, dto, actor);
  }

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  suspend(@Param('id') id: string, @Body() dto: SuspendUserDto, @GetUser() actor: { id: string }) {
    return this.users.suspend(id, dto, actor);
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  reactivate(@Param('id') id: string, @GetUser() actor: { id: string }) {
    return this.users.reactivate(id, actor);
  }

  @Post(':id/verify-email')
  @HttpCode(HttpStatus.OK)
  verifyEmail(@Param('id') id: string, @GetUser() actor: { id: string }) {
    return this.users.verifyEmail(id, actor);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post(':id/send-reset')
  @HttpCode(HttpStatus.OK)
  sendReset(@Param('id') id: string, @GetUser() actor: { id: string }) {
    return this.users.sendPasswordReset(id, actor);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @GetUser() actor: { id: string }) {
    return this.users.remove(id, actor);
  }
}
