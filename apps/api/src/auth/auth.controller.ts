import { Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { z } from 'zod';
import { changePasswordSchema, loginSchema, mfaCodeSchema, mfaVerifySchema } from '@af/shared';
import { env } from '../config/env';
import { ZodPipe } from '../common/zod.pipe';
import type { AccessContext } from './access-context';
import { ACCESS_COOKIE, REFRESH_COOKIE } from './auth.guard';
import { AuthService, IssuedTokens, RequestMeta } from './auth.service';
import { Ctx, Public } from './decorators';

const authLimit = () => ({ default: { limit: env().RATE_LIMIT_AUTH_PER_MINUTE, ttl: 60_000 } });
const refreshBody = z.object({ refreshToken: z.string().optional() });

@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private meta(req: Request): RequestMeta {
    return { ip: req.ip, userAgent: req.headers["user-agent"]?.slice(0, 300), requestId: req.id ? String(req.id) : undefined };
  }

  private cookieBase(): CookieOptions {
    return { httpOnly: true, secure: env().COOKIE_SECURE, sameSite: 'strict' };
  }

  private setCookies(res: Response, t: IssuedTokens): void {
    res.cookie(ACCESS_COOKIE, t.accessToken, { ...this.cookieBase(), path: '/', maxAge: t.expiresIn * 1000 });
    res.cookie(REFRESH_COOKIE, t.refreshToken, { ...this.cookieBase(), path: '/api/auth', expires: t.refreshExpiresAt });
  }

  private clearCookies(res: Response): void {
    res.clearCookie(ACCESS_COOKIE, { ...this.cookieBase(), path: '/' });
    res.clearCookie(REFRESH_COOKIE, { ...this.cookieBase(), path: '/api/auth' });
  }

  @Public()
  @Throttle(authLimit())
  @Post('login')
  @HttpCode(200)
  async login(@Body(new ZodPipe(loginSchema)) body: z.infer<typeof loginSchema>, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const r = await this.auth.login(body.email, body.password, this.meta(req));
    if (r.mfaRequired) return { mfaRequired: true, mfaToken: r.mfaToken };
    this.setCookies(res, r);
    // O refresh token nunca é exposto no corpo para clientes de navegador (fica em cookie httpOnly).
    return { mfaRequired: false, accessToken: r.accessToken, expiresIn: r.expiresIn };
  }

  @Public()
  @Throttle(authLimit())
  @Post('mfa/verify')
  @HttpCode(200)
  async mfaVerify(@Body(new ZodPipe(mfaVerifySchema)) body: z.infer<typeof mfaVerifySchema>, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const t = await this.auth.verifyMfaLogin(body.mfaToken, body.code, this.meta(req));
    this.setCookies(res, t);
    return { accessToken: t.accessToken, expiresIn: t.expiresIn };
  }

  /** Aceita o refresh token por cookie (navegador) ou corpo (integrações). */
  @Public()
  @Throttle(authLimit())
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Body(new ZodPipe(refreshBody)) body: z.infer<typeof refreshBody>, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const fromCookie = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (fromCookie && req.headers['x-requested-with'] !== 'XMLHttpRequest') throw new UnauthorizedException('Requisição bloqueada pela proteção CSRF.');
    const token = fromCookie ?? body.refreshToken;
    if (!token) throw new UnauthorizedException('Sessão ausente.');
    try {
      const t = await this.auth.refresh(token, this.meta(req));
      this.setCookies(res, t);
      return { accessToken: t.accessToken, expiresIn: t.expiresIn, ...(fromCookie ? {} : { refreshToken: t.refreshToken }) };
    } catch (e) {
      this.clearCookies(res);
      throw e;
    }
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Ctx() ctx: AccessContext, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(ctx);
    this.clearCookies(res);
  }

  @Get('me')
  me(@Ctx() ctx: AccessContext) { return this.auth.me(ctx); }

  @Post('change-password')
  @HttpCode(204)
  changePassword(@Ctx() ctx: AccessContext, @Body(new ZodPipe(changePasswordSchema)) b: z.infer<typeof changePasswordSchema>) {
    return this.auth.changePassword(ctx, b.currentPassword, b.newPassword);
  }

  @Post('mfa/setup')
  mfaSetup(@Ctx() ctx: AccessContext) { return this.auth.mfaSetup(ctx); }

  @Post('mfa/enable')
  @HttpCode(204)
  mfaEnable(@Ctx() ctx: AccessContext, @Body(new ZodPipe(mfaCodeSchema)) b: z.infer<typeof mfaCodeSchema>) { return this.auth.mfaEnable(ctx, b.code); }

  @Post('mfa/disable')
  @HttpCode(204)
  mfaDisable(@Ctx() ctx: AccessContext, @Body(new ZodPipe(mfaCodeSchema)) b: z.infer<typeof mfaCodeSchema>) { return this.auth.mfaDisable(ctx, b.code); }
}
