import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { paginationSchema, passwordSchema, userCreateSchema, userUpdateSchema } from '@af/shared';
import type { AccessContext } from '../auth/access-context';
import { Ctx, RequirePermissions } from '../auth/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { versionBody } from '../companies/companies.controller';
import { UsersService } from './users.service';

const resetBody = z.object({ password: passwordSchema });

@ApiTags('Usuários')
@Controller('users')
export class UsersController {
  constructor(private readonly svc: UsersService) {}

  @Get() @RequirePermissions('admin.users.read')
  list(@Ctx() ctx: AccessContext, @Query(new ZodPipe(paginationSchema)) q: z.infer<typeof paginationSchema>) { return this.svc.list(ctx, q); }

  @Get(':id') @RequirePermissions('admin.users.read')
  get(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string) { return this.svc.get(ctx, id); }

  @Post() @RequirePermissions('admin.users.write')
  create(@Ctx() ctx: AccessContext, @Body(new ZodPipe(userCreateSchema)) b: z.infer<typeof userCreateSchema>) { return this.svc.create(ctx, b); }

  @Patch(':id') @RequirePermissions('admin.users.write')
  update(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(userUpdateSchema)) b: z.infer<typeof userUpdateSchema>) { return this.svc.update(ctx, id, b); }

  @Post(':id/deactivate') @HttpCode(200) @RequirePermissions('admin.users.write')
  deactivate(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(versionBody)) b: z.infer<typeof versionBody>) { return this.svc.setActive(ctx, id, false, b.version); }

  @Post(':id/reactivate') @HttpCode(200) @RequirePermissions('admin.users.write')
  reactivate(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(versionBody)) b: z.infer<typeof versionBody>) { return this.svc.setActive(ctx, id, true, b.version); }

  @Post(':id/unlock') @HttpCode(200) @RequirePermissions('admin.users.write')
  unlock(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string) { return this.svc.unlock(ctx, id); }

  @Post(':id/reset-password') @HttpCode(204) @RequirePermissions('admin.users.write')
  reset(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(resetBody)) b: z.infer<typeof resetBody>) { return this.svc.resetPassword(ctx, id, b.password); }
}
