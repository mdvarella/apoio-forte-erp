import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { roleCreateSchema, roleUpdateSchema } from '@af/shared';
import type { AccessContext } from '../auth/access-context';
import { Ctx, RequirePermissions } from '../auth/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { RolesService } from './roles.service';

@ApiTags('Perfis e permissões')
@Controller()
export class RolesController {
  constructor(private readonly svc: RolesService) {}

  @Get('permissions') @RequirePermissions('admin.roles.read')
  catalog() { return this.svc.catalog(); }

  @Get('roles') @RequirePermissions('admin.roles.read')
  list(@Ctx() ctx: AccessContext) { return this.svc.list(ctx); }

  @Post('roles') @RequirePermissions('admin.roles.write')
  create(@Ctx() ctx: AccessContext, @Body(new ZodPipe(roleCreateSchema)) b: z.infer<typeof roleCreateSchema>) { return this.svc.create(ctx, b); }

  @Patch('roles/:id') @RequirePermissions('admin.roles.write')
  update(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(roleUpdateSchema)) b: z.infer<typeof roleUpdateSchema>) { return this.svc.update(ctx, id, b); }
}
