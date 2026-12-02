import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PermissionCode } from '@af/shared';
import type { AccessContext } from './access-context';

export const IS_PUBLIC = 'af:public';
export const PERMISSIONS_KEY = 'af:permissions';

/** Rota sem autenticação. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Exige a(s) permissão(ões) em ao menos um escopo; o serviço valida o escopo exato. */
export const RequirePermissions = (...p: PermissionCode[]) => SetMetadata(PERMISSIONS_KEY, p);

export const Ctx = createParamDecorator((_: unknown, ctx: ExecutionContext): AccessContext => {
  return ctx.switchToHttp().getRequest().access;
});
