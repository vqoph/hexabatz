import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { MikroORM } from '@mikro-orm/core';
import cookieParser from 'cookie-parser';
import type { Response } from 'express';
import { MainModule } from '@/main.module';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { isAllowedCorsOrigin } from '@/infra/http/cors-origins';

async function bootstrap() {
  // Raise JSON / urlencoded limits above Express's default 100kb.
  // Nest registers these via useBodyParser before init(); default parsers are
  // then skipped (see https://docs.nestjs.com/faq/raw-body#body-parser-size-limit).
  // Needed for long documents (~500 pocket pages ≈ 0.7 MiB markdown) saved as
  // a full-body JSON payload.
  const app = await NestFactory.create<NestExpressApplication>(MainModule);
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '5mb' });
  app.useBodyParser('urlencoded', { limit: '5mb', extended: true });

  // Initialize MikroORM
  const orm = app.get(MikroORM);
  await orm.getMigrator().up();

  // Document algos (outline / paginate / …) require hexabatz-core WASM.
  await ensureHexabatzCoreWasmNode();

  // Playwright e2e uses 127.0.0.1; Firefox often uses [::1]; local
  // FRONT_BASE_URL is typically localhost. Those are distinct origins.
  const frontBaseUrl = process.env.FRONT_BASE_URL || 'http://localhost:3000';
  const corsPolicy = {
    frontBaseUrl,
    isProduction: process.env.NODE_ENV === 'production',
  };
  app.enableCors({
    origin: (requestOrigin, callback) => {
      callback(null, isAllowedCorsOrigin(requestOrigin, corsPolicy));
    },
    credentials: true,
    exposedHeaders: [
      'ETag',
      'X-Document-Revision',
      'X-Document-Updated-At',
      // Needed so the web client can name downloads from Content-Disposition.
      'Content-Disposition',
    ],
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // API prefix
  app.setGlobalPrefix('api');

  if (process.env.NODE_ENV === 'production') {
    app.enableShutdownHooks(['SIGTERM', 'SIGINT'], { useProcessExit: true });
  }

  const port = parseInt(process.env.PORT || '3001', 10);
  // Bind all interfaces by default so physical devices can reach the API on LAN.
  const host = process.env.HOST || '0.0.0.0';

  // Liveness for Docker / deploy probes (not Swagger — Swagger is local-only).
  // APP_VERSION is injected at deploy time from version.txt (see deploy.yml).
  app.getHttpAdapter().get('/api/health', (_req, res: Response) => {
    res.status(200).json({
      status: 'ok',
      version: process.env.APP_VERSION ?? 'unknown',
    });
  });

  // Swagger / OpenAPI: local `npm run dev:api` only. Alpha + dev VPS set
  // NODE_ENV=production and must not expose the schema.
  const enableSwagger = process.env.NODE_ENV !== 'production';
  if (enableSwagger) {
    const config = new DocumentBuilder()
      .setTitle('Hexabatz API')
      .setDescription('Hexabatz API documentation')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);

    // OpenAPI JSON for RTK codegen / e2e readiness on localhost.
    app.getHttpAdapter().get('/api/docs-json', (_req, res: Response) => {
      res.setHeader('Content-Type', 'application/json');
      res.send(document);
    });
  }

  await app.listen(port, host);

  if (process.env.NODE_ENV !== 'production') {
    // nest start --watch SIGTERM's the child before respawning. Nest's async
    // shutdown hooks can take too long (Puppeteer, MikroORM), so the old process
    // keeps PORT bound → EADDRINUSE on the next compile.
    const httpServer = app.getHttpServer();
    const releasePortForWatchRestart = () => {
      try {
        httpServer.closeAllConnections?.();
      } catch {
        // ignore
      }
      httpServer.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 500).unref();
    };
    process.once('SIGTERM', releasePortForWatchRestart);
    process.once('SIGINT', releasePortForWatchRestart);
  }

  console.log(`Application is running on: http://localhost:${port}`);
  console.log(
    `Listening on ${host}:${port} (use your LAN IP from a phone, e.g. http://<lan-ip>:${port})`,
  );
  if (enableSwagger) {
    console.log(`Swagger documentation: http://localhost:${port}/api/docs`);
  }
}

bootstrap();
