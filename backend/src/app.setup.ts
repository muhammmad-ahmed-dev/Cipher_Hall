import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { AllExceptionsFilter } from './common/http-exception.filter.js';

/**
 * Global HTTP setup shared by main.ts and the e2e tests, so tests exercise
 * exactly the same prefix, validation, error shape and security headers as production.
 */
export function configureApp(app: NestExpressApplication) {
  const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',').map((o) => o.trim());

  app.setGlobalPrefix('api');
  // Security headers. CSP is for HTML pages; this is a JSON API (and Swagger UI needs inline scripts).
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.enableCors({ origin: origins, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  app.set('trust proxy', 1); // behind Render's load balancer: real client IP for rate limiting

  // DTO validation for every request: strip unknown fields, reject extras, convert types.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());

  // Local upload storage (used when Supabase Storage is not configured).
  const uploads = resolve(process.cwd(), 'uploads');
  mkdirSync(uploads, { recursive: true });
  app.useStaticAssets(uploads, { prefix: '/uploads' });

  const swagger = new DocumentBuilder()
    .setTitle('CipherHall API')
    .setDescription('REST API for the CipherHall cybersecurity learning platform')
    .setVersion('2.0.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, swagger));
  return app;
}
