import type { NextRequest } from 'next/server';

/**
 * Proxy de mesma origem para a API (BFF fino).
 * A URL da API é lida em tempo de execução (API_URL), permitindo usar a mesma imagem
 * em desenvolvimento, homologação e produção. Cookies httpOnly e cabeçalhos de segurança são repassados.
 */
export const dynamic = 'force-dynamic';

// cf-connecting-ip: IP real do cliente informado pelo Cloudflare; a API só o considera se CLIENT_IP_HEADER estiver configurado.
const FORWARD_REQUEST_HEADERS = ['authorization', 'content-type', 'cookie', 'user-agent', 'x-requested-with', 'x-request-id', 'accept', 'cf-connecting-ip'];
const DROP_RESPONSE_HEADERS = new Set(['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'set-cookie']);

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await ctx.params;
  const base = process.env.API_URL ?? 'http://localhost:4000';
  const target = new URL(`/api/${path.map(encodeURIComponent).join('/')}${req.nextUrl.search}`, base);

  const headers = new Headers();
  for (const h of FORWARD_REQUEST_HEADERS) {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  }
  const fwd = req.headers.get('x-forwarded-for');
  headers.set('x-forwarded-for', fwd ?? '127.0.0.1');

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : await req.arrayBuffer(),
      redirect: 'manual',
      cache: 'no-store',
    });
  } catch {
    return Response.json({ statusCode: 502, message: 'API indisponível. Tente novamente em instantes.' }, { status: 502 });
  }

  const out = new Headers();
  upstream.headers.forEach((v, k) => { if (!DROP_RESPONSE_HEADERS.has(k)) out.set(k, v); });
  for (const c of upstream.headers.getSetCookie()) out.append('set-cookie', c);
  return new Response(upstream.status === 204 ? null : upstream.body, { status: upstream.status, headers: out });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
