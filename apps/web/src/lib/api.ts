/**
 * Cliente HTTP da aplicação web.
 * - Mesma origem (rewrite do Next para a API) e cookies httpOnly.
 * - Cabeçalho X-Requested-With exigido pela proteção CSRF da API.
 * - Em 401, tenta renovar a sessão uma única vez (refresh token rotativo).
 */
export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly errors?: { field: string; message: string }[]) {
    super(message);
  }
}

let refreshing: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => setTimeout(() => (refreshing = null), 0));
  return refreshing;
}

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; retry?: boolean } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'XMLHttpRequest', ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 401 && init.retry !== false && !path.startsWith('/auth/login') && !path.startsWith('/auth/mfa/verify')) {
    if (await refreshSession()) return api<T>(path, { ...init, retry: false });
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.message ?? 'Erro inesperado.', data.errors);
  return data as T;
}

export const qs = (params: Record<string, string | number | boolean | undefined | null>): string => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  const str = s.toString();
  return str ? `?${str}` : '';
};
