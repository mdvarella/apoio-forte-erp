import { defineConfig, devices } from '@playwright/test';
import { execSync } from 'node:child_process';
import path from 'node:path';

/**
 * E2E contra a pilha real (API NestJS + Web Next.js + PostgreSQL) em banco isolado `apoioforte_e2e`.
 * Pré-requisito: `pnpm build` executado (API e Web).
 */
// Cada execução usa um banco NOVO e exclusivo (nenhum dado existente é apagado).
const BASE = process.env.E2E_DATABASE_BASE_URL ?? 'postgresql://postgres:postgres@localhost:5432';
process.env.E2E_DATABASE_URL ??= `${BASE}/apoioforte_e2e_${Date.now()}?schema=public`;
const DB = process.env.E2E_DATABASE_URL;

// Preparado aqui (e não em globalSetup) porque os webServers sobem antes do globalSetup.
// Executa uma única vez no processo principal; os workers herdam E2E_DB_READY.
// Somente operações não destrutivas: o Prisma cria o banco novo, aplica migrations e o seed de DEMONSTRAÇÃO.
if (!process.env.E2E_DB_READY) {
  if (!/apoioforte_e2e_\d+/.test(DB)) throw new Error('E2E_DATABASE_URL deve apontar para um banco apoioforte_e2e_<timestamp>.');
  const api = path.resolve(__dirname, '../api');
  const env = { ...process.env, DATABASE_URL: DB };
  execSync('npx prisma migrate deploy', { cwd: api, env, stdio: 'pipe' });
  execSync('npx tsx prisma/seed.ts --demo', { cwd: api, env, stdio: 'pipe' });
  process.env.E2E_DB_READY = '1';
}
const apiEnv = {
  DATABASE_URL: DB,
  NODE_ENV: 'production',
  JWT_ACCESS_SECRET: 'e2e-secret-'.padEnd(64, 'e'),
  APP_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64'),
  PORT: '4100',
  LOG_LEVEL: 'warn',
  RATE_LIMIT_AUTH_PER_MINUTE: '1000',
  CORS_ORIGIN: 'http://localhost:3100',
};

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3100', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', trace: 'off' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /(responsive|iphone)\.spec\.ts/ },
    { name: 'android', use: { ...devices['Pixel 7'] }, testMatch: /responsive\.spec\.ts/ },
    {
      // Motor do Safari (WebKit). WEBKIT_EXECUTABLE permite usar um WebKit instalado fora do caminho padrão.
      name: 'iphone',
      use: { ...devices['iPhone 15'], launchOptions: process.env.WEBKIT_EXECUTABLE ? { executablePath: process.env.WEBKIT_EXECUTABLE } : {} },
      testMatch: /(responsive|iphone)\.spec\.ts/,
    },
  ],
  webServer: [
    { command: 'node dist/main.js', cwd: '../api', env: apiEnv, url: 'http://localhost:4100/api/health', reuseExistingServer: false, timeout: 60_000 },
    { command: 'npx next start -p 3100', env: { API_URL: 'http://localhost:4100', NEXT_TELEMETRY_DISABLED: '1' }, url: 'http://localhost:3100/login', reuseExistingServer: false, timeout: 60_000 },
  ],
});
