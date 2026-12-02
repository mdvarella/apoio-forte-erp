import { z } from 'zod';

/** Configuração validada na inicialização — a aplicação não sobe com variáveis inválidas. */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET deve ter ao menos 32 caracteres'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  APP_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'APP_ENCRYPTION_KEY deve ter 32 bytes em base64'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  COOKIE_SECURE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  PORT: z.coerce.number().int().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(3).default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).default(15),
  RATE_LIMIT_AUTH_PER_MINUTE: z.coerce.number().int().min(1).default(10),
  /**
   * Cabeçalho com o IP real do cliente, definido pelo proxy de borda (ex.: "cf-connecting-ip" no Cloudflare).
   * Use SOMENTE quando a API não é acessível diretamente e a borda só aceita tráfego do proxy (ver SECURITY.md).
   */
  /** Quantidade de proxies confiáveis à frente da API (Express "trust proxy"). Ver docs/DEPLOYMENT.md. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  CLIENT_IP_HEADER: z.string().trim().toLowerCase().regex(/^[a-z0-9-]+$/).optional(),
});

export type Env = z.infer<typeof envSchema>;
let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n');
      throw new Error(`Configuração inválida:\n${issues}`);
    }
    cached = parsed.data;
  }
  return cached;
}
export const resetEnvCache = (): void => { cached = undefined; };
