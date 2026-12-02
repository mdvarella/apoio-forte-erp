import type { Request } from 'express';
import { clientIpMiddleware } from './client-ip';

const run = (header: string | undefined, headers: Record<string, string>) => {
  const req = { headers, ip: '10.0.0.1', ips: [] } as unknown as Request;
  clientIpMiddleware(header)(req, {} as never, () => undefined);
  return req;
};

describe('clientIpMiddleware', () => {
  it('usa o cabeçalho configurado quando contém um IP válido', () => {
    const req = run('cf-connecting-ip', { 'cf-connecting-ip': '203.0.113.7' });
    expect(req.ip).toBe('203.0.113.7');
    expect(req.ips).toEqual(['203.0.113.7']);
  });
  it('ignora valores inválidos e mantém o IP original', () => {
    expect(run('cf-connecting-ip', { 'cf-connecting-ip': 'nao-e-ip' }).ip).toBe('10.0.0.1');
  });
  it('sem configuração, ignora o cabeçalho (não confia em entrada do cliente)', () => {
    expect(run(undefined, { 'cf-connecting-ip': '203.0.113.7' }).ip).toBe('10.0.0.1');
  });
});
