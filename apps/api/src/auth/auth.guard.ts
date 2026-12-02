import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { PermissionCode } from '@af/shared';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { AccessLoader } from './access.loader';
import { IS_PUBLIC, PERMISSIONS_KEY } from './decorators';

export const ACCESS_COOKIE = 'af_at';
export const REFRESH_COOKIE = 'af_rt';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

interface AccessPayload { sub: string; org: string; sid: string; typ: 'access' }

/**
 * Guard global: autentica (Bearer ou cookie httpOnly), valida a sessão no banco,
 * aplica proteção CSRF para requisições autenticadas por cookie e verifica permissões.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly loader: AccessLoader,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handlers = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, handlers)) return true;
    const req = context.switchToHttp().getRequest<Request & { access?: unknown }>();

    const header = req.headers.authorization;
    const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    const token = bearer ?? req.cookies?.[ACCESS_COOKIE];
    if (!token) throw new UnauthorizedException('Autenticação necessária.');

    // SEC-R05: requisições mutáveis autenticadas por cookie exigem cabeçalho customizado (força preflight CORS).
    if (!bearer && !SAFE_METHODS.has(req.method) && req.headers['x-requested-with'] !== 'XMLHttpRequest') {
      throw new ForbiddenException('Requisição bloqueada pela proteção CSRF.');
    }

    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(token, { secret: env().JWT_ACCESS_SECRET, algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException('Sessão expirada ou inválida.');
    }
    if (payload.typ !== 'access') throw new UnauthorizedException('Token inválido.');

    const session = await this.prisma.session.findUnique({ where: { id: payload.sid }, select: { revokedAt: true, expiresAt: true, userId: true } });
    if (!session || session.revokedAt || session.expiresAt < new Date() || session.userId !== payload.sub) {
      throw new UnauthorizedException('Sessão encerrada.');
    }

    const access = await this.loader.load(payload.sub, payload.sid, {
      ip: req.ip,
      userAgent: req.headers['user-agent']?.slice(0, 300),
      requestId: req.id ? String(req.id) : undefined,
    });
    if (!access) throw new UnauthorizedException('Usuário inativo.');
    req.access = access;

    const required = this.reflector.getAllAndOverride<PermissionCode[]>(PERMISSIONS_KEY, handlers) ?? [];
    for (const p of required) if (!access.hasAny(p)) throw new ForbiddenException('Você não tem permissão para esta ação.');
    return true;
  }
}
