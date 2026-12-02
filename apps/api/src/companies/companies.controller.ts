import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { companyCreateSchema, companyUpdateSchema, paginationSchema } from '@af/shared';
import type { AccessContext } from '../auth/access-context';
import { Ctx, RequirePermissions } from '../auth/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { CompaniesService } from './companies.service';

export const versionBody = z.object({ version: z.number().int().nonnegative() });

@ApiTags('Empresas')
@Controller('companies')
export class CompaniesController {
  constructor(private readonly svc: CompaniesService) {}

  @Get() @RequirePermissions('admin.companies.read')
  list(@Ctx() ctx: AccessContext, @Query(new ZodPipe(paginationSchema)) q: z.infer<typeof paginationSchema>) { return this.svc.list(ctx, q); }

  @Get(':id') @RequirePermissions('admin.companies.read')
  get(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string) { return this.svc.get(ctx, id); }

  @Post() @RequirePermissions('admin.companies.write')
  create(@Ctx() ctx: AccessContext, @Body(new ZodPipe(companyCreateSchema)) b: z.infer<typeof companyCreateSchema>) { return this.svc.create(ctx, b); }

  @Patch(':id') @RequirePermissions('admin.companies.write')
  update(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(companyUpdateSchema)) b: z.infer<typeof companyUpdateSchema>) { return this.svc.update(ctx, id, b); }

  @Post(':id/deactivate') @HttpCode(200) @RequirePermissions('admin.companies.write')
  deactivate(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(versionBody)) b: z.infer<typeof versionBody>) { return this.svc.setActive(ctx, id, false, b.version); }

  @Post(':id/reactivate') @HttpCode(200) @RequirePermissions('admin.companies.write')
  reactivate(@Ctx() ctx: AccessContext, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(versionBody)) b: z.infer<typeof versionBody>) { return this.svc.setActive(ctx, id, true, b.version); }
}
