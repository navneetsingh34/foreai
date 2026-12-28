import * as dotenv from 'dotenv';
dotenv.config();

import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const nodeEnv = process.env.NODE_ENV || 'development';

  const requiredEnv = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'DATABASE_URL'];
  if (nodeEnv === 'production') requiredEnv.push('FRONTEND_URL');
  const missingEnv = requiredEnv.filter((key) => !process.env[key]?.trim());
  if (missingEnv.length > 0) {
    logger.error(`Missing critical environment variables: ${missingEnv.join(', ')}`);
    process.exit(1);
  }

  const app = await NestFactory.create(AppModule, { rawBody: true }); // rawBody: Stripe webhook signatures

  // How many proxies sit in front of the API. Behind Vercel (which forwards the visitor's address) and Render's own
  // load balancer that is 2; with 1 every visitor would look like the same address and share one rate limit.
  const proxyHops = parseInt(process.env.TRUST_PROXY_HOPS ?? '', 10);
  app.getHttpAdapter().getInstance().set('trust proxy', Number.isFinite(proxyHops) && proxyHops >= 0 ? proxyHops : 1);
  app.use(cookieParser());
  app.use(helmet());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  const allowedOrigins = [
    process.env.FRONTEND_URL?.trim().replace(/\/$/, ''),
    ...(nodeEnv === 'production' ? [] : ['http://localhost:3000']),
  ].filter((v): v is string => Boolean(v));

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Accept', 'x-csrf-token'],
  });

  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  const port = parseInt(process.env.PORT || '4000', 10);
  await app.listen(port);
  logger.log(`FOREAI API running at http://localhost:${port}/api/v1`);
}

bootstrap().catch((error) => {
  Logger.error('Error starting server', error, 'Bootstrap');
  process.exit(1);
});
