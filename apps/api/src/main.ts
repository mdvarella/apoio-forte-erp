import 'reflect-metadata';
import { createApp } from './bootstrap';
import { env } from './config/env';

async function main(): Promise<void> {
  const app = await createApp();
  await app.listen(env().PORT);
}
void main();
