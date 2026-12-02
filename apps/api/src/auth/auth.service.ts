import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import { env } from '../config/env';
import { decryptSecret, encryptSecret, randomToken, sha256 } from '../common/crypto';
import { AuditActor, AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AccessContext } from './access-context';

authenticator.options = { window: 1 };
export const BCRYPT_COST = 12;
// Hash de senha inexistente para equalizar o tempo de resposta quando o e-mail não existe (anti-enumeração).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_COST);
const GENERIC_LOGIN_ERROR = 'E-mail ou senha inválidos, ou conta temporariamente bloqueada.';

export interface RequestMeta { ip?: string; userAgent?: string; requestId?: string }
export interface IssuedTokens { accessToken: string; refreshToken: string; expiresIn: number; refreshExpiresAt: Date }
export type LoginResult = { mfaRequired: true; mfaToken: string } | ({ mfaRequired: false } & IssuedTokens);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  hashPassword(plain: string): Promise<string> { return bcrypt.hash(plain, BCRYPT_COST); }

  async login(email: string, password: string, meta: RequestMeta): Promise<LoginResult> {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const actorBase: AuditActor = { ...meta, userId: user?.id, organizationId: user?.organizationId };

    if (!user) {
      await bcrypt.compare(password, DUMMY_HASH);
      await this.audit.record(this.prisma, actorBase, { action: 'AUTH_LOGIN_FAILED', entity: 'user', metadata: { email, reason: 'unknown_email' } });
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }
    if (!user.active) {
      await bcrypt.compare(password, DUMMY_HASH);
      await this.audit.record(this.prisma, actorBase, { action: 'AUTH_LOGIN_FAILED', entity: 'user', entityId: user.id, metadata: { reason: 'inactive' } });
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await this.audit.record(this.prisma, actorBase, { action: 'AUTH_LOGIN_FAILED', entity: 'user', entityId: user.id, metadata: { reason: 'locked' } });
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      const { LOGIN_MAX_ATTEMPTS, LOGIN_LOCK_MINUTES } = env();
      // Incremento atômico para não perder tentativas concorrentes.
      const updated = await this.prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: { increment: 1 } } });
      const lock = updated.failedLoginCount >= LOGIN_MAX_ATTEMPTS;
      if (lock) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: { lockedUntil: new Date(Date.now() + LOGIN_LOCK_MINUTES * 60_000), failedLoginCount: 0 },
        });
      }
      await this.audit.record(this.prisma, actorBase, {
        action: lock ? 'AUTH_ACCOUNT_LOCKED' : 'AUTH_LOGIN_FAILED', entity: 'user', entityId: user.id,
        metadata: { reason: 'bad_password', attempts: updated.failedLoginCount },
      });
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    if (user.mfaEnabled) {
      const mfaToken = await this.jwt.signAsync({ sub: user.id, typ: 'mfa' }, { secret: env().JWT_ACCESS_SECRET, expiresIn: 300 });
      return { mfaRequired: true, mfaToken };
    }
    return { mfaRequired: false, ...(await this.completeLogin(user.id, user.organizationId, meta, 'password')) };
  }

  async verifyMfaLogin(mfaToken: string, code: string, meta: RequestMeta): Promise<IssuedTokens> {
    let sub: string;
    try {
      const p = await this.jwt.verifyAsync<{ sub: string; typ: string }>(mfaToken, { secret: env().JWT_ACCESS_SECRET, algorithms: ['HS256'] });
      if (p.typ !== 'mfa') throw new Error();
      sub = p.sub;
    } catch {
      throw new UnauthorizedException('Etapa de verificação expirada. Faça login novamente.');
    }
    const user = await this.prisma.user.findUnique({ where: { id: sub } });
    if (!user || !user.active || !user.mfaEnabled || !user.mfaSecretEnc) throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    if (!authenticator.verify({ token: code, secret: decryptSecret(user.mfaSecretEnc) })) {
      await this.audit.record(this.prisma, { ...meta, userId: user.id, organizationId: user.organizationId }, { action: 'AUTH_MFA_FAILED', entity: 'user', entityId: user.id });
      throw new UnauthorizedException('Código de verificação inválido.');
    }
    return this.completeLogin(user.id, user.organizationId, meta, 'password+totp');
  }

  private async completeLogin(userId: string, organizationId: string, meta: RequestMeta, method: string): Promise<IssuedTokens> {
    return this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
      const tokens = await this.createSession(tx, userId, organizationId, meta);
      await this.audit.record(tx, { ...meta, userId, organizationId }, { action: 'AUTH_LOGIN', entity: 'user', entityId: userId, metadata: { method } });
      return tokens;
    });
  }

  private async createSession(tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0], userId: string, organizationId: string, meta: RequestMeta): Promise<IssuedTokens> {
    const { REFRESH_TTL_DAYS, JWT_ACCESS_TTL_SECONDS, JWT_ACCESS_SECRET } = env();
    const refreshToken = randomToken();
    const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 86_400_000);
    const session = await tx.session.create({
      data: { userId, refreshTokenHash: sha256(refreshToken), expiresAt: refreshExpiresAt, ip: meta.ip, userAgent: meta.userAgent },
    });
    const accessToken = await this.jwt.signAsync(
      { sub: userId, org: organizationId, sid: session.id, typ: 'access' },
      { secret: JWT_ACCESS_SECRET, expiresIn: JWT_ACCESS_TTL_SECONDS, algorithm: 'HS256' },
    );
    return { accessToken, refreshToken, expiresIn: JWT_ACCESS_TTL_SECONDS, refreshExpiresAt };
  }

  /**
   * Rotação de refresh token (SEC-R04). Reuso de token já rotacionado indica roubo:
   * todas as sessões do usuário são revogadas.
   */
  async refresh(refreshToken: string, meta: RequestMeta): Promise<IssuedTokens> {
    const session = await this.prisma.session.findUnique({ where: { refreshTokenHash: sha256(refreshToken) }, include: { user: true } });
    if (!session) throw new UnauthorizedException('Sessão inválida.');
    const actor = { ...meta, userId: session.userId, organizationId: session.user.organizationId };
    if (session.revokedAt) {
      if (session.revokedReason === 'rotated') {
        await this.prisma.session.updateMany({ where: { userId: session.userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'reuse_detected' } });
        await this.audit.record(this.prisma, actor, { action: 'AUTH_REFRESH_REUSE_DETECTED', entity: 'session', entityId: session.id });
      }
      throw new UnauthorizedException('Sessão encerrada.');
    }
    if (session.expiresAt < new Date() || !session.user.active) throw new UnauthorizedException('Sessão expirada.');

    return this.prisma.$transaction(async (tx) => {
      // Revogação condicional: impede que duas requisições concorrentes rotacionem o mesmo token.
      const { count } = await tx.session.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason: 'rotated', lastUsedAt: new Date() },
      });
      if (count !== 1) throw new UnauthorizedException('Sessão encerrada.');
      return this.createSession(tx, session.userId, session.user.organizationId, meta);
    });
  }

  async logout(ctx: AccessContext): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.session.updateMany({ where: { id: ctx.sessionId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'logout' } });
      await this.audit.record(tx, ctx, { action: 'AUTH_LOGOUT', entity: 'session', entityId: ctx.sessionId });
    });
  }

  async me(ctx: AccessContext) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: ctx.userId },
      select: {
        id: true, name: true, email: true, mfaEnabled: true, lastLoginAt: true,
        organization: { select: { id: true, name: true, isDemo: true } },
        roles: { select: { role: { select: { code: true, name: true } }, company: { select: { id: true, tradeName: true } }, branch: { select: { id: true, name: true } } } },
      },
    });
    return { ...user, permissions: ctx.allPermissions() };
  }

  async changePassword(ctx: AccessContext, current: string, next: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: ctx.userId } });
    if (!(await bcrypt.compare(current, user.passwordHash))) throw new BadRequestException('Senha atual incorreta.');
    if (await bcrypt.compare(next, user.passwordHash)) throw new BadRequestException('A nova senha deve ser diferente da atual.');
    const hash = await this.hashPassword(next);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash: hash, passwordChangedAt: new Date(), version: { increment: 1 } } });
      // Encerra as demais sessões após troca de senha.
      await tx.session.updateMany({ where: { userId: user.id, revokedAt: null, id: { not: ctx.sessionId } }, data: { revokedAt: new Date(), revokedReason: 'password_changed' } });
      await this.audit.record(tx, ctx, { action: 'AUTH_PASSWORD_CHANGED', entity: 'user', entityId: user.id });
    });
  }

  async mfaSetup(ctx: AccessContext): Promise<{ secret: string; otpauthUrl: string }> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: ctx.userId } });
    if (user.mfaEnabled) throw new BadRequestException('A verificação em duas etapas já está ativa.');
    const secret = authenticator.generateSecret();
    await this.prisma.user.update({ where: { id: user.id }, data: { mfaSecretEnc: encryptSecret(secret) } });
    return { secret, otpauthUrl: authenticator.keyuri(user.email, 'APOIO FORTE ERP', secret) };
  }

  async mfaEnable(ctx: AccessContext, code: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: ctx.userId } });
    if (user.mfaEnabled) throw new BadRequestException('A verificação em duas etapas já está ativa.');
    if (!user.mfaSecretEnc) throw new BadRequestException('Inicie a configuração antes de ativar.');
    if (!authenticator.verify({ token: code, secret: decryptSecret(user.mfaSecretEnc) })) throw new BadRequestException('Código inválido.');
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { mfaEnabled: true, version: { increment: 1 } } });
      await this.audit.record(tx, ctx, { action: 'AUTH_MFA_ENABLED', entity: 'user', entityId: user.id });
    });
  }

  async mfaDisable(ctx: AccessContext, code: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: ctx.userId } });
    if (!user.mfaEnabled || !user.mfaSecretEnc) throw new BadRequestException('A verificação em duas etapas não está ativa.');
    if (!authenticator.verify({ token: code, secret: decryptSecret(user.mfaSecretEnc) })) throw new ForbiddenException('Código inválido.');
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { mfaEnabled: false, mfaSecretEnc: null, version: { increment: 1 } } });
      await this.audit.record(tx, ctx, { action: 'AUTH_MFA_DISABLED', entity: 'user', entityId: user.id });
    });
  }
}
