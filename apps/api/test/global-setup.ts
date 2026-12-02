import { execSync } from 'node:child_process';

export default function setup(): void {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/apoioforte_test?schema=public';
  if (!/test/.test(url)) throw new Error('Por segurança, o banco de testes deve conter "test" no nome.');
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url }, stdio: 'pipe' });
}
