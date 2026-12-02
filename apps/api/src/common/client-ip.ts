import { isIP } from 'node:net';
import type { NextFunction, Request, Response } from 'express';

/**
 * Usa o IP informado pelo proxy de borda (ex.: Cloudflare `cf-connecting-ip`) como IP do cliente.
 * Afeta rate limiting, bloqueio de login e auditoria. Valores inválidos são ignorados.
 */
export function clientIpMiddleware(header?: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (header) {
      const raw = req.headers[header];
      const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
      if (value && isIP(value)) {
        Object.defineProperty(req, 'ip', { value, configurable: true });
        Object.defineProperty(req, 'ips', { value: [value], configurable: true });
      }
    }
    next();
  };
}
