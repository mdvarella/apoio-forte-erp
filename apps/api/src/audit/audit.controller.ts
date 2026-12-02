import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { paginationSchema } from '@af/shared';
import type { AccessContext } from '../auth/access-context';
import { Ctx, RequirePermissions } from '../auth/decorators';
import { ZodPipe } from '../common/zod.pipe';
import { AuditService } from './audit.service';

const auditQuery = paginationSchema.extend({
  entity: z.string().max(60).optional(),
  entityId: z.string().max(64).optional(),
  userId: z.string().uuid().optional(),
});

@ApiTags('Auditoria')
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @RequirePermissions('audit.logs.read')
  list(@Ctx() ctx: AccessContext, @Query(new ZodPipe(auditQuery)) q: z.infer<typeof auditQuery>) {
    return this.audit.list(ctx, q);
  }
}
