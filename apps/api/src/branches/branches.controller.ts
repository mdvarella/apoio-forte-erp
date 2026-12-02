import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { branchCreateSchema, branchUpdateSchema, paginationSchema } from '@af/shared';
import type { AccessContext } from '../auth/access-context';
import { Ctx, RequirePermissions } from '../auth/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { versionBody } from '../companies/companies.controller';
import { BranchesService } from './branches.service';

const branchQuery = paginationSchema.extend({ companyId: z.string().uuid().optional() });

@ApiTags('Filiais')
@Controller('branches')
export class BranchesController {
  constructor(private readonly svc: BranchesService) {}

  @Get() @RequirePermissions('admin.branches.read')
  list(@Ctx() ctx: AccessContext, @Query(new ZodPipe(branchQuery)) q: z.infer<typeof branchQuery>) { return this.svc.list(ctx, q); }

  @Get(':id') @RequirePermissions('admin.branches.read')
  get(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string) { return this.svc.get(ctx, id); }

  @Post() @RequirePermissions('admin.branches.write')
  create(@Ctx() ctx: AccessContext, @Body(new ZodPipe(branchCreateSchema)) b: z.infer<typeof branchCreateSchema>) { return this.svc.create(ctx, b); }

  @Patch(':id') @RequirePermissions('admin.branches.write')
  update(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(branchUpdateSchema)) b: z.infer<typeof branchUpdateSchema>) { return this.svc.update(ctx, id, b); }

  @Post(':id/deactivate') @HttpCode(200) @RequirePermissions('admin.branches.write')
  deactivate(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(versionBody)) b: z.infer<typeof versionBody>) { return this.svc.setActive(ctx, id, false, b.version); }

  @Post(':id/reactivate') @HttpCode(200) @RequirePermissions('admin.branches.write')
  reactivate(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(versionBody)) b: z.infer<typeof versionBody>) { return this.svc.setActive(ctx, id, true, b.version); }
}
