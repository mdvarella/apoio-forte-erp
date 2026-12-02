import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { clientIpMiddleware } from './common/client-ip';
import { env } from './config/env';

export async function createApp(opts: { logger?: boolean } = {}): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true, logger: opts.logger === false ? false : undefined });
  if (opts.logger !== false) app.useLogger(app.get(Logger));
  app.set('trust proxy', env().TRUST_PROXY_HOPS);
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  app.use(clientIpMiddleware(env().CLIENT_IP_HEADER));
  app.enableCors({ origin: env().CORS_ORIGIN.split(','), credentials: true });
  app.enableShutdownHooks();

  const doc = new DocumentBuilder()
    .setTitle('APOIO FORTE ERP — API')
    .setDescription('API REST do APOIO FORTE ERP. Autenticação por Bearer token ou cookie httpOnly.')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, doc), { jsonDocumentUrl: 'api/docs/openapi.json' });
  return app;
}
